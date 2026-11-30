<template>
    <button class="v-button" :style="buttonStyle">{{ propValue }}</button>
</template>

<script>
import OnEvent from '@/custom-component/common/OnEvent'

export default {
    name: 'VButton',
    extends: OnEvent,
    props: {
        propValue: {
            type: String,
            default: '',
        },
        element: {
            type: Object,
            default: () => {},
        },
    },
    computed: {
        // 按钮自己的 css 写死了白底灰字,预设要生效就得把 element.style 绑到按钮上。
        // 没设过的字段返回空串,空串不会覆盖 css 默认值。
        buttonStyle() {
            const s = (this.element && this.element.style) || {}
            return {
                color: s.color || '',
                backgroundColor: s.backgroundColor || '',
                borderColor: s.borderColor || '',
                borderWidth: s.borderWidth ? `${s.borderWidth}px` : '',
                borderStyle: s.borderWidth ? s.borderStyle || 'solid' : '',
                borderRadius: s.borderRadius || '',
                fontSize: s.fontSize ? `${s.fontSize}px` : '',
            }
        },
    },
}
</script>

<style lang="scss" scoped>
.v-button {
    display: inline-block;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    background: #fff;
    border: 1px solid #dcdfe6;
    color: #606266;
    -webkit-appearance: none;
    text-align: center;
    box-sizing: border-box;
    outline: 0;
    margin: 0;
    transition: .1s;
    font-weight: 500;
    width: 100%;
    height: 100%;
    font-size: 14px;

    &:active {
        color: #3a8ee6;
        border-color: #3a8ee6;
        outline: 0;
    }

    &:hover {
        background-color: #ecf5ff;
        color: #3a8ee6;
    }
}
</style>
