/**
 * 给「样式写在 style 上」的组件用的预设 mixin
 *
 * 这类组件(文字/按钮/表格/形状/时间/边框/装饰)没有自己的渲染参数,
 * 预设就是往 curComponent.style 里写几个 css 字段。
 *
 *   mixins: [stylePresetMixin(TEXT_STYLES)]
 *   <PresetPicker :value="curComponent.style.presetStyle" :presets="presets" @change="applyPreset" />
 *
 * 预设 id 顺手记在 style.presetStyle,重开大屏时下拉框能回显。
 */
export default function stylePresetMixin(presets) {
    return {
        data() {
            return {
                presets,
            }
        },
        computed: {
            curComponent() {
                return this.$store.state.curComponent
            },
        },
        methods: {
            applyPreset(value) {
                const item = this.presets.find(p => p.value === value)
                if (!item || !this.curComponent) return
                Object.keys(item.style || {}).forEach(key => {
                    this.$set(this.curComponent.style, key, item.style[key])
                })
                // 必须用 $set:presetStyle 原本不存在,直接赋值不是响应式的,
                // 下拉框上的文字就不会变
                this.$set(this.curComponent.style, 'presetStyle', value)
                this.$store.commit('recordSnapshot')
            },
        },
    }
}
