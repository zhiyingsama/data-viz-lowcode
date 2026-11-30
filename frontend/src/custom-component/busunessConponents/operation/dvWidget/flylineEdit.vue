<template>
    <div class="flyline-edit">
        <el-collapse :value="['bg', 'points', 'style']" accordion>
            <el-collapse-item name="bg" title="底图">
                <el-form label-width="90px">
                    <el-form-item label="底图地址">
                        <el-input v-model="cfg.bgImgUrl" placeholder="留空则使用内置网格底图"></el-input>
                    </el-form-item>
                    <el-form-item label="网格底图">
                        <el-switch v-model="useGrid"></el-switch>
                    </el-form-item>
                </el-form>
            </el-collapse-item>

            <el-collapse-item name="points" title="城市坐标">
                <div class="flyline-edit__row" v-for="(item, i) in points" :key="i">
                    <el-input v-model="item.name" size="mini" placeholder="名称" style="width: 76px"></el-input>
                    <el-input v-model.number="item.coord[0]" size="mini" placeholder="X" style="width: 66px"></el-input>
                    <el-input v-model.number="item.coord[1]" size="mini" placeholder="Y" style="width: 66px"></el-input>
                    <i class="el-icon-remove-outline flyline-edit__del" @click="removePoint(i)"></i>
                </div>
                <el-button size="mini" icon="el-icon-plus" @click="addPoint">添加城市</el-button>
                <div class="flyline-edit__hint">
                    坐标是 0~1 的比例(不是经纬度,也不是 0~100):0.5 表示容器的一半
                </div>
            </el-collapse-item>

            <el-collapse-item name="style" title="航线样式">
                <el-form label-width="90px">
                    <el-form-item label="线条颜色">
                        <el-color-picker v-model="cfg.line.color" show-alpha></el-color-picker>
                    </el-form-item>
                    <el-form-item label="线条宽度">
                        <el-input-number v-model="cfg.line.width" :min="0.5" :max="10" :step="0.5"></el-input-number>
                    </el-form-item>
                    <el-form-item label="曲率">
                        <el-input-number v-model="cfg.k" :min="-1" :max="1" :step="0.1"></el-input-number>
                    </el-form-item>
                    <el-form-item label="光晕">
                        <el-switch v-model="cfg.halo.show"></el-switch>
                    </el-form-item>
                    <el-form-item label="光晕颜色">
                        <el-color-picker v-model="cfg.halo.color" show-alpha></el-color-picker>
                    </el-form-item>
                </el-form>
            </el-collapse-item>
        </el-collapse>

        <div class="flyline-edit__msg">
            <span v-if="errMsg" style="color: #f56c6c">{{ errMsg }}</span>
            <span v-else style="color: #67c23a">配置有效</span>
        </div>
    </div>
</template>

<script>
// 飞线图专用面板。
// 之前它只能靠 bgImgUrl 配一张外部地图图片,没有图时 DvFlylineChart 会在 render 里
// 直接抛 "Cannot read properties of undefined (reading 'toString')",
// 因为 paths 是 createFlylinePaths 依赖背景图算出来的,没有图就没有 paths[0]。
// 这里改成用内置网格底图(见 flylineGrid),让坐标点能直接在右侧配置。
const DEFAULT_GRID_BG = 'linear-gradient(0deg, rgba(0,0,0,0) 0%, rgba(20,52,102,0) 100%)'

export default {
    name: 'DvFlylineEdit',
    computed: {
        // 直接改 store 里的 propValue.config(字符串),每次改动重新序列化写回
        raw() {
            const cur = this.$store.state.curComponent
            if (!cur || !cur.propValue) {
                return {}
            }
            try {
                return JSON.parse(cur.propValue.config) || {}
            } catch (e) {
                return {}
            }
        },
        cfg: {
            get() {
                return this.raw
            },
            set(val) {
                this.commit(val)
            },
        },
        // config.points 是 { position: [x, y], text: '城市名' } 数组。
        // DataV 的 mergeConfig 只有在 item 不是裸数组时才保留 text,
        // 裸数组会被转成 { position: item, text: '' } 把城市名丢掉。
        points() {
            const pts = Array.isArray(this.raw.points) ? this.raw.points : []

            return pts.map(p => {
                if (Array.isArray(p)) {
                    return { name: '', coord: [Number(p[0]), Number(p[1])] }
                }

                return {
                    name: p.text || '',
                    coord: Array.isArray(p.position) ? [Number(p.position[0]), Number(p.position[1])] : [0.5, 0.5],
                }
            })
        },
        useGrid: {
            get() {
                return !this.raw.bgImgUrl
            },
            set(val) {
                const next = { ...this.raw }
                if (val) {
                    delete next.bgImgUrl
                } else {
                    next.bgImgUrl = ''
                }
                this.commit(next)
            },
        },
        errMsg() {
            const pts = this.raw.points
            if (!Array.isArray(pts) || pts.length < 2) {
                return '至少需要 2 个城市坐标'
            }
            return ''
        },
    },
    methods: {
        commit(obj) {
            const cur = this.$store.state.curComponent
            if (!cur || !cur.propValue) {
                return
            }
            // config 在注册表里是 JSON 字符串(为了能安全内联进左栏 id 属性),
            // 这里改完重新序列化写回。$set 保证已存在的 key 也能触发视图更新。
            this.$set(cur.propValue, 'config', JSON.stringify(obj, null, 2))
        },
        addPoint() {
            this.commit(this.withPoints([...this.points, { name: '新城市', coord: [0.5, 0.5] }]))
        },
        removePoint(i) {
            this.commit(this.withPoints(this.points.filter((_, idx) => idx !== i)))
        },
        // 把视图数据写回 config.points / config.texts 两个数组
        withPoints(list) {
            const next = { ...this.raw }
            next.points = list.map(p => ({ position: [Number(p.coord[0]), Number(p.coord[1])], text: p.name || '' }))

            return next
        },
    },
}
</script>

<style lang="scss" scoped>
.flyline-edit {
    &__row {
        display: flex;
        align-items: center;
        margin-bottom: 6px;
    }
    &__del {
        margin-left: 6px;
        color: #f56c6c;
        cursor: pointer;
    }
    &__hint {
        margin-top: 6px;
        font-size: 12px;
        line-height: 18px;
        opacity: 0.6;
    }
    &__msg {
        margin-top: 8px;
        font-size: 12px;
    }
}
</style>