<template>
    <div :class="{ 'component-list': theme == 'light', 'component-list-dark': theme == 'dark' }" @dragstart="handleDragStart">
        <!-- <div
            v-for="(item, index) in componentList"
            :key="index"
            class="list"
            draggable
            :data-index="index"
        >
            <span class="iconfont" :class="'icon-' + item.icon"></span>
        </div> -->
        <el-collapse accordion @change="handleGroupChange">
            <el-collapse-item name="basic">
                <template slot="title">
                    <i class="el-icon-s-finance titleIcon" />
                    <h3>基础模块</h3>
                </template>
                <div v-for="(item, index) in basicComponents" :id="JSON.stringify(item)" :key="index" class="list" draggable :data-index="index">
                    <div style="margin-left: 30px">
                        <span v-if="item.icon" class="iconfont titleIcon" :class="'icon-' + item.icon" />
                        <span v-if="item.elementicon" class="el-icon iconfont titleIcon" :class="item.elementicon" />
                        <span>{{ item.label }}</span>
                    </div>
                </div>
            </el-collapse-item>
            <el-collapse-item name="border">
                <template slot="title">
                    <i class="el-icon-full-screen titleIcon" />
                    <h3>边框模块</h3>
                </template>
                <div v-for="(item, index) in borderBox" :id="JSON.stringify(item)" :key="index" class="list list-preview" draggable :data-index="index">
                    <!-- 折叠状态下不渲染,展开时挂载,否则组件会按 0x0 初始化导致预览全黑 -->
                    <div class="preview" v-if="activeGroup === 'border'">
                        <div class="preview-inner" :key="activeGroup + '-' + index" :style="previewStyle(item)">
                            <component :is="item.component" :element="previewElement(item)" class="preview-comp" />
                        </div>
                    </div>
                    <div class="list-label">
                        <span v-if="item.icon" class="iconfont titleIcon" :class="'icon-' + item.icon" />
                        <span>{{ item.label }}</span>
                    </div>
                </div>
            </el-collapse-item>
            <el-collapse-item name="decoration">
                <template slot="title">
                    <i class="el-icon-data-analysis titleIcon" />
                    <h3>装饰模块</h3>
                </template>
                <div v-for="(item, index) in decoration" :id="JSON.stringify(item)" :key="index" class="list list-preview" draggable :data-index="index">
                    <!-- 同上:展开时再挂载 -->
                    <div class="preview" v-if="activeGroup === 'decoration'">
                        <div class="preview-inner" :key="activeGroup + '-' + index" :style="previewStyle(item)">
                            <component :is="item.component" :element="previewElement(item)" class="preview-comp" />
                        </div>
                    </div>
                    <div class="list-label">
                        <span v-if="item.icon" class="iconfont titleIcon" :class="'icon-' + item.icon" />
                        <span>{{ item.label }}</span>
                    </div>
                </div>
            </el-collapse-item>
            <el-collapse-item name="chart">
                <template slot="title">
                    <!-- <i class="el-icon-box titleIcon" /> -->
                    <span class="iconfont titleIcon" :class="'icon-shangwutubiao-'" />
                    <h3>图表模块</h3>
                </template>
                <el-collapse accordion>
                    <div v-for="(item, index) in busunessConponents.eCharts" :id="JSON.stringify(item)" :key="index" class="list" draggable :data-index="index">
                        <div style="margin-left: 30px">
                            <span v-if="item.icon" class="iconfont titleIcon" :class="'icon-' + item.icon" />
                            <span v-if="item.elementicon" class="el-icon iconfont titleIcon" :class="item.elementicon" />
                            <span>{{ item.label }}</span>
                        </div>
                    </div>
                </el-collapse>
            </el-collapse-item>
        </el-collapse>
    </div>
</template>

<script>
import componentList from '@/custom-component/component-list'
import basicComponents from '@/custom-component/basicComponents/'
import busunessConponents from '@/custom-component/busunessConponents/'
import borderBox from '@/custom-component/borderBox/'
import decoration from '@/custom-component/decoration/'

export default {
    data() {
        return {
            componentList,
            basicComponents,
            borderBox,
            decoration,
            busunessConponents,
            // 当前展开的分组名(对应 el-collapse-item 的 name)
            activeGroup: '',
            expandTimer: null,
        }
    },
    computed: {
        theme() {
            return this.$store.state.theme
        },
    },
    mounted() {
        // console.log(this.basicComponents)
    },
    beforeDestroy() {
        clearTimeout(this.expandTimer)
    },
    methods: {
        // el-collapse accordion 的 change 事件:参数为当前展开项的 name,收起时为空字符串
        handleGroupChange(name) {
            const target = name === undefined ? '' : name
            if (target === '') {
                this.activeGroup = ''
                return
            }
            // 等展开动画(300ms)结束再挂载,否则容器高度还是 0,组件仍会按 0x0 初始化
            clearTimeout(this.expandTimer)
            this.expandTimer = setTimeout(() => {
                this.activeGroup = target
            }, 320)
        },
        // 预览框可用尺寸(左栏宽 200,减 padding 和边框)
        previewStyle(item) {
            const boxW = 168
            const boxH = 84
            const w = item.style.width || 300
            const h = item.style.height || 200
            const scale = Math.min(boxW / w, boxH / h, 1)
            return {
                width: w + 'px',
                height: h + 'px',
                transform: `scale(${scale})`,
            }
        },
        // 给预览组件造一个最小可用的 element,避免改动注册表里的原始数据
        previewElement(item) {
            return { ...item, style: { ...item.style } }
        },
        handleDragStart(e) {
            // 从预览图/文字上按下时 e.target 可能不是 .list,需要向上找最近的 .list
            const el = e.target.closest('.list')
            if (!el) return
            e.dataTransfer.setData('index', el.dataset.index)
            // 拖拽时通过id将组件数据传递  :id="JSON.stringify(item)"
            e.dataTransfer.setData('id', el.id)
        },
    },
}
</script>

<style lang="scss" scoped>
.component-list {
    height: 65%;
    padding: 0 10px 0 10px;
    background: #fff;
    color: #303133;
    .titleIcon {
        font-size: 16px;
        margin-top: -5px;
        margin-right: 5px;
        color: rgba(34, 113, 218, 0.856);
    }
    .list {
        width: 100%;
        height: 30px;
        border: 1px solid rgba(34, 113, 218, 0.856);
        border-radius: 3%;
        cursor: grab;
        text-align: center;
        // color: #fff;
        padding: 2px 5px;
        margin-top: 5px;
        display: flex;
        align-items: center;
        // justify-content: center;
        // position: relative;

        &:active {
            cursor: grabbing;
        }

        .iconfont {
            margin-right: 4px;
            font-size: 16px;
            color: rgba(34, 113, 218, 0.856);
        }
        .el-icon {
            margin-right: 4px;
            font-size: 18px;
            color: rgba(34, 113, 218, 0.856);
        }

        .icon-wenben,
        .icon-biaoge {
            font-size: 16px;
        }

        .icon-tupian {
            font-size: 16px;
        }
    }
}
.component-list-dark {
    height: 65%;
    padding: 0 10px 0 10px;
    background: rgba(78, 72, 72, 1);
    color: #fff;
    .titleIcon {
        font-size: 18px;
        margin-top: -5px;
        margin-right: 5px;
        color: #fff;
    }
    .list {
        width: 100%;
        height: 30px;
        border: 1px solid rgba(122, 123, 126, 0.747);
        border-radius: 3%;
        cursor: grab;
        text-align: center;
        color: #fff;
        padding: 2px 5px;
        margin-top: 5px;
        display: flex;
        align-items: center;
        // justify-content: center;
        // position: relative;

        &:active {
            cursor: grabbing;
        }

        .iconfont {
            margin-right: 4px;
            font-size: 18px;
            color: #fff;
        }
        .el-icon {
            margin-right: 4px;
            font-size: 20px;
            color: #fff;
        }

        .icon-wenben,
        .icon-biaoge {
            font-size: 18px;
        }

        .icon-tupian {
            font-size: 16px;
        }
    }
}
// 带实时预览的列表项(边框/装饰模块),亮色暗色共用
.component-list,
.component-list-dark {
    .list-preview {
        height: auto;
        padding: 6px 5px 4px;
        display: block;

        .preview {
            width: 100%;
            height: 84px;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #10131a;
            border-radius: 2px;
            // 预览不参与交互,保证拖拽事件落在 .list 上
            pointer-events: none;
        }
        .preview-inner {
            flex: none;
            transform-origin: center center;

            // 组件根节点是个没有宽高的裸 div(正式画布里由编辑器定位样式给尺寸),
            // 这里必须显式撑满,否则内部 height:100% 会塌成 0 导致预览全黑
            .preview-comp {
                width: 100%;
                height: 100%;
            }
        }
        .list-label {
            display: flex;
            align-items: center;
            justify-content: center;
            margin-top: 4px;
            font-size: 12px;

            .titleIcon {
                margin-right: 4px;
                margin-top: 0;
                font-size: 14px;
            }
        }
    }
}
</style>
