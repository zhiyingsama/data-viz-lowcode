<!--
 * description: 预设风格选择器
 * 用法:
 *   <PresetPicker :value="preset" :presets="presets" @change="applyPreset" />
 * presets 里每一项: { value, label, thumb, colors, bg }
 *   thumb  交给 PresetThumb 决定画什么形状,取值见 PresetThumb
 *   colors 这组预设的主色,既用于缩略图也用于触发器上的小色点
 * 真正的参数写入由使用方在 @change 里完成,这里只管选。
-->
<template>
    <div class="preset-picker">
        <span class="preset-picker__label">{{ title }}</span>
        <el-popover
            v-model="visible"
            placement="bottom-end"
            trigger="click"
            :width="284"
            popper-class="preset-popper"
        >
            <div slot="reference" class="preset-picker__trigger" :title="current ? current.label : '选择预设'">
                <span class="preset-picker__dot" :style="{ backgroundColor: dotColor }" />
                <span class="preset-picker__text">{{ current ? current.label : '选择预设' }}</span>
                <i class="el-icon-arrow-down preset-picker__caret" :class="{ 'is-open': visible }" />
            </div>

            <div class="preset-grid">
                <div
                    v-for="item in presets"
                    :key="item.value"
                    class="preset-card"
                    :class="{ 'is-active': item.value === value }"
                    @click="pick(item)"
                >
                    <PresetThumb :type="item.thumb" :colors="item.colors" :bg="item.bg" />
                    <span class="preset-card__name">{{ item.label }}</span>
                    <i v-if="item.value === value" class="el-icon-check preset-card__check" />
                </div>
            </div>
        </el-popover>
    </div>
</template>

<script>
import PresetThumb from './PresetThumb'

export default {
    name: 'PresetPicker',
    components: { PresetThumb },
    props: {
        value: {
            type: String,
            default: '',
        },
        presets: {
            type: Array,
            default: () => [],
        },
        title: {
            type: String,
            default: '预设风格',
        },
    },
    data() {
        return {
            visible: false,
        }
    },
    computed: {
        current() {
            return this.presets.find(item => item.value === this.value) || null
        },
        dotColor() {
            return (this.current && this.current.colors && this.current.colors[0]) || '#666'
        },
    },
    methods: {
        pick(item) {
            this.visible = false
            this.$emit('change', item.value)
        },
    },
}
</script>

<style lang="scss" scoped>
.preset-picker {
    display: flex;
    align-items: center;
    padding: 6px 0;
    margin-bottom: 8px;
}

.preset-picker__label {
    width: 100px;
    flex: 0 0 100px;
    font-size: 12px;
    text-align: right;
    padding-right: 12px;
    box-sizing: border-box;
}

.preset-picker__trigger {
    flex: 1;
    min-width: 0;
    height: 30px;
    display: flex;
    align-items: center;
    padding: 0 8px;
    border: 1px solid rgba(160, 160, 160, .35);
    border-radius: 4px;
    cursor: pointer;
    background: rgba(255, 255, 255, .04);
    transition: border-color .2s;

    &:hover {
        border-color: #409eff;
    }
}

.preset-picker__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    margin-right: 8px;
    flex: 0 0 10px;
    box-shadow: 0 0 0 1px rgba(255, 255, 255, .25) inset;
}

.preset-picker__text {
    flex: 1;
    font-size: 12px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.preset-picker__caret {
    font-size: 12px;
    opacity: .6;
    transition: transform .2s;

    &.is-open {
        transform: rotate(180deg);
    }
}
</style>

<style lang="scss">
.preset-popper {
    padding: 10px !important;
    background: #22262e !important;
    border: 1px solid rgba(255, 255, 255, .12) !important;
}

.preset-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
    max-height: 320px;
    overflow-y: auto;
}

.preset-card {
    position: relative;
    padding: 4px;
    border: 1px solid rgba(255, 255, 255, .1);
    border-radius: 6px;
    cursor: pointer;
    background: rgba(255, 255, 255, .03);
    transition: border-color .2s, transform .2s;

    &:hover {
        border-color: #409eff;
        transform: translateY(-1px);
    }

    &.is-active {
        border-color: #409eff;
        box-shadow: 0 0 0 1px #409eff inset;
    }
}

.preset-card__name {
    display: block;
    margin-top: 4px;
    font-size: 12px;
    line-height: 16px;
    color: #e6e8eb;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.preset-card__check {
    position: absolute;
    top: 8px;
    right: 8px;
    font-size: 12px;
    color: #fff;
    background: #409eff;
    border-radius: 50%;
    padding: 2px;
}
</style>
