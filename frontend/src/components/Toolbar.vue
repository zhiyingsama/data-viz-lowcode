<template>
    <div :class="{ toolbar: theme == 'light', 'toolbar-dark': theme == 'dark' }" :style="{ background: theme == 'light' ? '#fff' : 'rgba(78, 72, 72, 1)' }">
        <div class="toolbar-left">
            <div class="dash-name" :title="`${dashName || '未命名大屏'} · 点击重命名`" @click="rename">
                <i class="el-icon-data-board" />
                <span>{{ dashName || '未命名大屏' }}</span>
                <i class="el-icon-edit" />
            </div>
            <el-button type="text" icon="el-icon-back" @click="backHome">返回</el-button>
            <el-button type="text" icon="el-icon-caret-left" @click="undo">撤消</el-button>
            <el-button type="text" icon="el-icon-caret-right" @click="redo">重做</el-button>
            <label for="input" type="text" class="insert" :style="{ background: theme == 'light' ? '#fff' : 'rgba(78, 72, 72, 1)' }">
                <i class="el-icon-upload"></i> 插入图片
                <input id="input" type="file" hidden @change="handleFileChange" />
            </label>

            <el-button type="text" icon="el-icon-s-platform" @click="preview()">预览</el-button>
            <el-button type="text" icon="el-icon-folder-checked" :loading="saving" @click="save()">保存</el-button>
            <el-button type="text" icon="el-icon-download" :loading="exporting" @click="handleExport">导出大屏</el-button>
            <el-button type="text" icon="el-icon-error" @click="clearCanvas">清空画布</el-button>
            <el-button type="text" icon="el-icon-s-help" :disabled="!areaData.components.length" @click="compose">组合</el-button>
            <el-button type="text" icon="el-icon-pie-chart" :disabled="!curComponent || curComponent.isLock || curComponent.component != 'Group'" @click="decompose"> 拆分 </el-button>

            <el-button type="text" icon="el-icon-lock" :disabled="!curComponent || curComponent.isLock" @click="lock"> 锁定 </el-button>
            <el-button type="text" icon="el-icon-unlock" :disabled="!curComponent || !curComponent.isLock" @click="unlock"> 解锁 </el-button>
            <el-button type="text" icon="el-icon-camera-solid" @click="preview(true)"> 截图 </el-button>
            <el-button type="text" icon="el-icon-full-screen" @click="fullScreen">全屏</el-button>

            <el-dropdown style="margin-left: 10px" trigger="click" class="ratio" @command="handleCommand">
                <!-- <span class="iconfont icon-agora_chaoqing-gaofenbianshuai" style="font-size: 14px" /> -->
                <span class="el-dropdown-link">分辨率<i class="el-icon-arrow-down el-icon--right" /> </span>
                <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item v-for="(item, index) in piexls" :key="index" :command="index">{{ item.label }}</el-dropdown-item>
                </el-dropdown-menu>
            </el-dropdown>
            <div class="canvas-config">
                <!-- <span>分辨率</span> -->
                <input ref="fenbianlv" v-model.number="canvasStyleData.width" :disabled="disabled" />
                <span>*</span>
                <input v-model.number="canvasStyleData.height" :disabled="disabled" />
            </div>
            <el-button style="margin-left: 10px" type="text" icon="el-icon-s-tools" @click="setting">设置</el-button>

            <!-- 
            <div class="canvas-config">
                <span>比例</span>
                <input v-model="scale" @input="handleScaleChange" /> %
            </div> -->
        </div>
        <div>
            <span class="iconfont theme-icon" :class="{ 'icon-taiyang': theme == 'light', 'icon-yueliang': theme == 'dark' }" @click="changeTheme"></span>
        </div>

        <!-- 预览 -->
        <Preview v-if="isShowPreview" :is-screenshot="isScreenshot" @close="handlePreviewChange" />
    </div>
</template>

<script>
import generateID from '@/utils/generateID'
import toast from '@/utils/toast'
import { mapState } from 'vuex'
import Preview from '@/components/Editor/Preview'
import { commonStyle, commonAttr } from '@/custom-component/component-list'
import eventBus from '@/utils/eventBus'
import { deepCopy, $ } from '@/utils/utils'
import { divide, multiply } from 'mathjs'
import { debounce, throttle } from '@/utils/debounce.js'
import { exportDashboard, isExportSupported } from '@/utils/exportDashboard'
import { getMeta, saveDashboard, renameDashboard } from '@/utils/dashboardStore'
import { rememberDir } from '@/utils/dirPicker'
import { captureThumbnail } from '@/utils/thumbnail'

export default {
    components: { Preview },
    data() {
        return {
            isShowPreview: false,
            exporting: false,
            needToChange: ['top', 'left', 'width', 'height', 'fontSize'],
            scale: '100%',
            timer: null,
            isScreenshot: false,
            dashName: '',
            saving: false,
            piexls: [
                { label: '本设备', width: window.screen.width * window.devicePixelRatio, height: window.screen.height * window.devicePixelRatio },
                { label: '4K', width: 3840, height: 2160, value: '3840X2160' },
                { label: '2k', width: 2048, height: 1080, value: '2048X1080' },
                { label: '1080P', width: 1920, height: 1080, value: '1920X1080' },
                { label: '720P', width: 1366, height: 768, value: '1366X768' },
                { label: 'iPhoneXR', width: 414, height: 896, value: '414X896' },
                { label: 'iPhoneSE', width: 375, height: 667, value: '375X667' },
                { label: 'iPhone12Pro', width: 390, height: 884, value: '390X884' },
                { label: 'GalaxyS8+', width: 360, height: 740, value: '360X740' },
                { label: 'GalaxyS20Ultra+', width: 412, height: 915, value: 'X' },
                { label: 'iPadAir', width: 820, height: 1180, value: '820X1180' },
                { label: 'iPadMini', width: 768, height: 1024, value: '768X1024' },
                { label: 'SurfacePro7', width: 912, height: 1368, value: '912X1368' },
                { label: 'NestHub', width: 1024, height: 600, value: '1024X600' },
                { label: 'NestMax', width: 1028, height: 800, value: '1028X800' },
                { label: '自定义' },
            ],
            disabled: true, // 是否自定义分辨率
        }
    },
    computed: {
        ...mapState(['componentData', 'canvasStyleData', 'areaData', 'curComponent', 'curComponentIndex']),
        theme() {
            return this.$store.state.theme
        },
        // 当前编辑的大屏 id 就是路由上的 ?id=，不再单独用 props 往下传
        dashId() {
            return this.$route.query.id
        },
    },
    watch: {
        // 计算组件宽高，便于只监听宽高，不然监听一整个style会造成卡顿
        // changeW_and_H: {
        //     // 监听节流
        //     handler: throttle(function (newVal) {
        //         console.log('监听节流')
        //         this.setcharts()
        //     }, 500),
        //     deep: true,
        // },
    },
    created() {
        eventBus.$on('preview', this.preview)
        eventBus.$on('save', this.save)
        eventBus.$on('clearCanvas', this.clearCanvas)
        this.scale = this.canvasStyleData.scale
        this.refreshName()
    },
    // 不再像旧版那样在 mounted 里用本机屏幕尺寸覆盖画布宽高。
    // 大屏自己存了分辨率，打开时应该还原它，而不是被当前这台电脑改掉。
    methods: {
        format(value) {
            return multiply(value, divide(parseFloat(this.scale), 100))
        },

        getOriginStyle(value) {
            return divide(value, divide(parseFloat(this.canvasStyleData.scale), 100))
        },

        handleScaleChange() {
            clearTimeout(this.timer)
            this.timer = setTimeout(() => {
                // 画布比例设一个最小值，不能为 0
                // eslint-disable-next-line no-bitwise
                this.scale = ~~this.scale || 1
                const componentData = deepCopy(this.componentData)
                componentData.forEach((component) => {
                    Object.keys(component.style).forEach((key) => {
                        if (this.needToChange.includes(key)) {
                            if (key === 'fontSize' && component.style[key] === '') return

                            // 根据原来的比例获取样式原来的尺寸
                            // 再用原来的尺寸 * 现在的比例得出新的尺寸
                            component.style[key] = this.format(this.getOriginStyle(component.style[key]))
                        }
                    })
                })

                this.$store.commit('setComponentData', componentData)
                // 更新画布数组后，需要重新设置当前组件，否则在改变比例后，直接拖动圆点改变组件大小不会生效 https://github.com/woai3c/visual-drag-demo/issues/74
                this.$store.commit('setCurComponent', { component: componentData[this.curComponentIndex], index: this.curComponentIndex })
                this.$store.commit('setCanvasStyle', {
                    ...this.canvasStyleData,
                    scale: this.scale,
                })
            }, 1000)
        },

        lock() {
            this.$store.commit('lock')
        },

        unlock() {
            this.$store.commit('unlock')
        },

        compose() {
            this.$store.commit('compose')
            this.$store.commit('recordSnapshot')
        },

        decompose() {
            this.$store.commit('decompose')
            this.$store.commit('recordSnapshot')
        },

        undo() {
            this.$store.commit('undo')
        },

        redo() {
            this.$store.commit('redo')
        },

        setting() {
            this.$store.state.curComponent = null
        },

        handleFileChange(e) {
            const file = e.target.files[0]
            if (!file.type.includes('image')) {
                toast('只能插入图片')
                return
            }

            const reader = new FileReader()
            reader.onload = (res) => {
                const fileResult = res.target.result
                const img = new Image()
                img.onload = () => {
                    this.$store.commit('addComponent', {
                        component: {
                            ...commonAttr,
                            id: generateID(),
                            component: 'Picture',
                            label: '图片',
                            icon: '',
                            propValue: {
                                url: fileResult,
                                flip: {
                                    horizontal: false,
                                    vertical: false,
                                },
                            },
                            style: {
                                ...commonStyle,
                                top: 0,
                                left: 0,
                                width: img.width,
                                height: img.height,
                            },
                        },
                    })

                    this.$store.commit('recordSnapshot')

                    // 修复重复上传同一文件，@change 不触发的问题
                    $('#input').setAttribute('type', 'text')
                    $('#input').setAttribute('type', 'file')
                }

                img.src = fileResult
            }

            reader.readAsDataURL(file)
        },

        /**
         * 预览：带 id 打开新标签页，预览页从资产库读数据。
         * 旧版是先把画布写进 localStorage 再打开固定路由，所以只能预览「当前」那块。
         */
        async preview(screenshot) {
            // 截图按钮（toolbar 里传 true）：走编辑器内的弹层，导出 PNG
            if (screenshot === true) {
                if (!this.componentData.length) {
                    this.$message.warning('画布还是空的，先拖几个组件进来')
                    return
                }
                this.isScreenshot = true
                this.isShowPreview = true
                return
            }

            if (!this.dashId) {
                this.$message.error('当前没有打开大屏')
                return
            }
            if (!this.componentData.length) {
                this.$message.warning('画布还是空的，先拖几个组件进来')
                return
            }

            // 预览页是独立标签页，只能读 localStorage，读不到编辑器里的内存状态。
            // 所以点预览必须先落盘一次，否则刚拖进来还没保存的组件在预览里全是空的，
            // 看起来就是「一片黑」。窗口要先同步开出来：await 之后再 window.open
            // 会被浏览器当成非用户手势直接拦掉。
            const win = window.open('', '_blank')
            const saved = await this.save(true)
            if (!saved) {
                if (win) win.close()
                return
            }
            const { href } = this.$router.resolve({
                name: 'dragHomePreview',
                query: { id: this.dashId },
            })
            if (win) {
                win.location.href = href
            } else {
                // 弹窗被拦时至少给个提示，而不是点了没反应
                this.$message.warning('预览窗口被浏览器拦掉了，允许本站弹窗后再试')
            }
        },

        /**
         * 保存到资产库。
         * silent 为 true 时不弹「已保存」—— 返回列表前、打开预览前的自动保存用它。
         * 返回 true/false，让调用方知道到底落盘了没有（预览必须落盘成功才开页面）。
         */
        async save(silent) {
            if (!this.dashId) {
                this.$message.error('当前没有打开大屏')
                return false
            }
            this.saving = true
            let thumb = ''
            try {
                thumb = await captureThumbnail(document.querySelector('#editor'))
            } catch (e) {
                // 截图失败不该挡着保存，保留上一张封面就行
                thumb = ''
            }
            try {
                saveDashboard(this.dashId, {
                    componentData: this.componentData,
                    canvasStyleData: this.canvasStyleData,
                    thumb,
                })
                if (silent !== true) {
                    this.$message.success('已保存')
                }
                return true
            } catch (e) {
                this.$message.error('保存失败：本地存储空间不足，删掉几块旧大屏再试')
                return false
            } finally {
                this.saving = false
            }
        },

        refreshName() {
            const meta = getMeta(this.dashId)
            this.dashName = meta ? meta.name : ''
        },

        rename() {
            if (!this.dashId) {
                return
            }
            this.$prompt('大屏名称', '重命名', {
                inputValue: this.dashName,
                inputPattern: /\S/,
                inputErrorMessage: '名字不能为空',
            })
                .then(({ value }) => {
                    renameDashboard(this.dashId, value)
                    this.refreshName()
                })
                .catch(() => {})
        },

        /**
         * 导出成一个独立文件夹,里面的 index.html 双击即可打开,不依赖本站和后端。
         * 流程:先问文件夹名 → 再弹系统目录选择框 → 写文件。
         */
        async handleExport() {
            if (!isExportSupported()) {
                this.$message.error('当前浏览器不支持导出到本地目录,请使用 Chrome 或 Edge 86+')
                return
            }
            if (!this.componentData.length) {
                this.$message.warning('画布还是空的,先拖几个组件进来再导出')
                return
            }

            // 文件夹名必须在用户手势里确定,否则浏览器会拦截 showDirectoryPicker
            let folderName
            try {
                const pad = n => String(n).padStart(2, '0')
                const d = new Date()
                const defaultName = `大屏-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
                const res = await this.$prompt(
                    '导出的文件夹会创建在你接下来选择的目录下。',
                    '导出大屏',
                    {
                        inputValue: defaultName,
                        inputPattern: /^[^/\\:*?"<>|]+$/,
                        inputErrorMessage: '文件夹名不能包含 / \\ : * ? " < > |',
                        confirmButtonText: '选择目录',
                        cancelButtonText: '取消',
                    },
                )
                folderName = res.value
            } catch (e) {
                return // 用户点了取消
            }

            this.exporting = true
            try {
                const result = await exportDashboard({
                    componentData: this.componentData,
                    canvasStyleData: this.canvasStyleData,
                    folderName,
                })
                // 把导出用的目录记成「本地目录」的当前目录:导出完就能去
                // 「我的大屏 → 本地目录」里直接看到并打开这块大屏。
                try {
                    await rememberDir(result.dirHandle)
                } catch (e) {
                    // 句柄存不进 IndexedDB 不影响已经导出好的文件
                }
                const bound = (result.datasets || []).length
                this.$alert(
                    `已写入目录 <b>${result.directory}</b> 下的 <b>${result.folder}/</b>(${result.fileCount} 个文件)。`
                    + (bound ? `<br><br>其中 ${bound} 个被图表连接的数据集已打包进 <b>data/datasets.js</b>。` : '')
                    + '<br><br>双击该目录里的 <b>index.html</b> 就能打开大屏,不需要本项目、不需要后端。'
                    + '<br><br>也可以在 <b>我的大屏 → 本地目录</b> 里找到它,点一下就在平台内打开。',
                    '导出完成',
                    { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' },
                )
            } catch (e) {
                // 用户按 Esc / 点了取消
                if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) {
                    return
                }
                this.$message.error('导出失败:' + (e && e.message ? e.message : e))
            } finally {
                this.exporting = false
            }
        },

        clearCanvas() {
            this.$store.commit('setCurComponent', { component: null, index: null })
            this.$store.commit('setComponentData', [])
            this.$store.commit('recordSnapshot')
        },

        handlePreviewChange() {
            this.isShowPreview = false
            this.isScreenshot = false
            this.$store.commit('setEditMode', 'edit')
        },

        // 全屏
        fullScreen() {
            const el = document.querySelector('.full_Screen')
            if (document.fullscreenEnabled && el) {
                el.requestFullscreen()
            }
        },
        // 选择分辨率
        handleCommand(index) {
            if (this.piexls[index].label == '自定义') {
                this.disabled = false
                this.$refs.fenbianlv.focus()
            } else {
                this.componentDataChange(this.piexls[index].width, this.piexls[index].height)
                this.canvasStyleData.width = this.piexls[index].width
                this.canvasStyleData.height = this.piexls[index].height
            }
            console.log(this.canvasStyleData)
        },
        // 切换分辨率后从新计算组件组件样式
        componentDataChange(piexls_width, piexls_height) {
            const componentData = deepCopy(this.componentData)
            let width_p = this.canvasStyleData.width / piexls_width
            let height_p = this.canvasStyleData.height / piexls_height
            // console.log(this.width, this.height)
            componentData.forEach((component) => {
                const left = component.style.left
                const top = component.style.top
                const height = component.style.height
                const width = component.style.width
                component.style.left = left / width_p
                component.style.top = top / height_p
                component.style.height = height / height_p
                component.style.width = width / width_p
            })
            this.$store.commit('setComponentData', componentData)
        },
        async backHome() {
            // 返回前先存一次，免得用户以为「返回」等于丢弃。
            // 要 await：不 await 的话路由一换，截图那步拿不到 #editor，
            // 封面就存成空的了。
            await this.save(true)
            this.$router.push({ name: 'dashboardList' })
        },

        changeTheme() {
            if (this.theme === 'light') {
                this.$store.state.theme = 'dark'
            } else {
                this.$store.state.theme = 'light'
            }
        },
    },
}
</script>

<style lang="scss" scoped>
.toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
    white-space: nowrap;
    overflow-x: auto;
    border-bottom: 1px solid #dcdfe6;

    .toolbar-left {
        display: flex;
        align-items: center;
    }

    .dash-name {
        display: flex;
        align-items: center;
        max-width: 220px;
        margin-right: 6px;
        padding: 4px 8px;
        border-radius: 4px;
        color: #303133;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: background .2s;

        span {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        i {
            font-size: 12px;

            &:first-child {
                margin-right: 6px;
                color: #409eff;
            }

            &:last-child {
                margin-left: 6px;
                color: #909399;
                opacity: 0;
                transition: opacity .2s;
            }
        }

        &:hover {
            background: #f2f6fc;

            i:last-child {
                opacity: 1;
            }
        }
    }

    .el-button--text {
        color: #303133;
    }
    .el-button.is-disabled,
    .el-button.is-disabled:focus,
    .el-button.is-disabled:hover {
        color: rgba(161, 159, 159, 0.925) !important;
    }
    .canvas-config {
        display: inline-block;
        color: #303133;
        font-size: 14px;
        input {
            width: 50px;
            margin-left: 4px;
            font-size: 12px;
            outline: none;
            padding: 0 5px;
            border: 1px solid rgb(87, 81, 81);
            color: rgba(100, 96, 96, 0.678);
            // background-color: rgba(221, 221, 221, 0);
        }

        span {
            margin-left: 10px;
        }
    }

    .insert {
        display: inline-block;
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
        // border: 1px solid #dcdfe6;
        color: #303133;
        appearance: none;
        text-align: center;
        box-sizing: border-box;
        outline: 0;
        margin: 0;
        transition: 0.1s;
        font-weight: 500;
        padding: 9px 15px;
        font-size: 14px;
        border-radius: 3px;
        // margin-left: 10px;

        // &:active {
        //     color: #3a8ee6;
        //     border-color: #3a8ee6;
        //     outline: 0;
        // }

        // &:hover {
        //     background-color: #ecf5ff;
        //     color: #3a8ee6;
        // }
    }
    .el-button--text {
        // color: #000;
        font-size: 14px;
    }
    .el-dropdown {
        color: rgb(22, 21, 21);
        font-size: 14px;
    }
    .theme-icon {
        color: rgb(218, 221, 10);
        font-size: 26px;
    }
}
.toolbar-dark {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
    white-space: nowrap;
    overflow-x: auto;
    background: #fff;
    color: #000;
    border-bottom: 1px solid rgba(100, 96, 96, 0.678);

    .toolbar-left {
        display: flex;
        align-items: center;
    }

    .dash-name {
        display: flex;
        align-items: center;
        max-width: 220px;
        margin-right: 6px;
        padding: 4px 8px;
        border-radius: 4px;
        color: #ddd;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: background .2s;

        span {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        i {
            font-size: 12px;

            &:first-child {
                margin-right: 6px;
                color: #409eff;
            }

            &:last-child {
                margin-left: 6px;
                color: #909399;
                opacity: 0;
                transition: opacity .2s;
            }
        }

        &:hover {
            background: rgba(255, 255, 255, .08);

            i:last-child {
                opacity: 1;
            }
        }
    }

    .el-button--text {
        color: #ddd;
    }
    .el-button.is-disabled,
    .el-button.is-disabled:focus,
    .el-button.is-disabled:hover {
        color: rgba(161, 159, 159, 0.925) !important;
    }
    .canvas-config {
        display: inline-block;
        color: #ddd;
        font-size: 14px;
        input {
            width: 50px;
            margin-left: 4px;
            font-size: 12px;
            outline: none;
            padding: 0 5px;
            border: 1px solid #ddd;
            color: #fff;
            background-color: rgba(221, 221, 221, 0);
        }

        span {
            margin-left: 10px;
        }
    }

    .insert {
        display: inline-block;
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
        // border: 1px solid #dcdfe6;
        color: #ddd;
        appearance: none;
        text-align: center;
        box-sizing: border-box;
        outline: 0;
        margin: 0;
        transition: 0.1s;
        font-weight: 500;
        padding: 9px 15px;
        font-size: 14px;
        border-radius: 3px;
        // margin-left: 10px;

        // &:active {
        //     color: #3a8ee6;
        //     border-color: #3a8ee6;
        //     outline: 0;
        // }

        // &:hover {
        //     background-color: #ecf5ff;
        //     color: #3a8ee6;
        // }
    }
    .el-button--text {
        // color: #000;
        font-size: 14px;
    }
    .el-dropdown {
        color: #ddd;
        font-size: 14px;
    }
    .theme-icon {
        color: rgb(31, 143, 218);
        font-size: 18px;
    }
}
.fenbianlv {
    display: flex;
    align-items: center;
}
</style>
