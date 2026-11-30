/**
 * 各组件的预设风格
 *
 * 每个预设都带三样东西:
 *   value  唯一标识,写进组件的 preset 字段用于回显
 *   label  下拉列表里显示的名字
 *   thumb  缩略图形状,取值见 common/PresetThumb.vue
 *   colors 主色,缩略图/色点自动用它
 * 另外带一份给组件用的参数(style 或 propValue / colors 等),由各 Attr 自己写入。
 *
 * 这里只放「多个组件共用」的预设;只有某一个组件才用的预设写在它自己的 Attr.vue 里。
 */

/* ---------------- 图表配色 ---------------- */

export const CHART_THEMES = [
    {
        value: 'tech',
        label: '科技蓝',
        colors: ['#00c2ff', '#2f7bff', '#7ee6ff', '#26d0a8', '#ffd166'],
        bg: '#061a2e',
        text: '#dcefff',
        axis: 'rgba(160, 216, 255, 0.35)',
        splitLine: 'rgba(160, 216, 255, 0.12)',
        axisLabel: 'rgba(200, 232, 255, 0.75)',
    },
    {
        value: 'green',
        label: '青绿',
        colors: ['#42e3c1', '#16a085', '#9dfbd8', '#2ecc71', '#d7f7a3'],
        bg: '#04180f',
        text: '#dcfff2',
        axis: 'rgba(120, 240, 200, 0.35)',
        splitLine: 'rgba(120, 240, 200, 0.12)',
        axisLabel: 'rgba(200, 255, 235, 0.75)',
    },
    {
        value: 'violet',
        label: '紫金',
        colors: ['#a86bff', '#ffd166', '#6c5ce7', '#ff9ff3', '#feca57'],
        bg: '#150d2b',
        text: '#efe6ff',
        axis: 'rgba(200, 170, 255, 0.35)',
        splitLine: 'rgba(200, 170, 255, 0.12)',
        axisLabel: 'rgba(230, 215, 255, 0.75)',
    },
    {
        value: 'warm',
        label: '暖橙',
        colors: ['#ff7a45', '#ffa940', '#ffd666', '#f5222d', '#fa8c16'],
        bg: '#1b0d05',
        text: '#ffe9d6',
        axis: 'rgba(255, 190, 150, 0.35)',
        splitLine: 'rgba(255, 190, 150, 0.12)',
        axisLabel: 'rgba(255, 225, 205, 0.75)',
    },
]

export const chartTheme = value => CHART_THEMES.find(item => item.value === value) || CHART_THEMES[0]

// 图表主题下拉用:形状由使用方指定(柱/折线/饼/环)
export const chartPresets = thumb => CHART_THEMES.map(item => ({
    value: item.value,
    label: item.label,
    thumb,
    colors: item.colors,
    bg: item.bg,
}))

/* ---------------- 边框 / 装饰 ---------------- */

// dv-border-box / dv-decoration 只吃颜色,所以预设就是一套配色方案
export const FRAME_THEMES = [
    {
        value: 'tech',
        label: '科技蓝',
        thumb: 'frame',
        colors: ['#00c2ff', '#1b6bff', '#0a2a4a'],
        bg: '#061426',
        style: {
            otherColorLeft: '#00c2ff',
            otherColorRigth: '#1b6bff',
            otherBgColor: 'rgba(0, 194, 255, 0.06)',
            color: '#00c2ff',
        },
    },
    {
        value: 'green',
        label: '青绿',
        thumb: 'frame',
        colors: ['#42e3c1', '#16a085', '#08231c'],
        bg: '#04180f',
        style: {
            otherColorLeft: '#42e3c1',
            otherColorRigth: '#16a085',
            otherBgColor: 'rgba(66, 227, 193, 0.06)',
            color: '#42e3c1',
        },
    },
    {
        value: 'violet',
        label: '紫金',
        thumb: 'frame',
        colors: ['#a86bff', '#ffd166', '#1a1030'],
        bg: '#150d2b',
        style: {
            otherColorLeft: '#a86bff',
            otherColorRigth: '#ffd166',
            otherBgColor: 'rgba(168, 107, 255, 0.06)',
            color: '#a86bff',
        },
    },
    {
        value: 'red',
        label: '暗红',
        thumb: 'frame',
        colors: ['#ff4d4f', '#ffa39e', '#2b0a0a'],
        bg: '#1b0708',
        style: {
            otherColorLeft: '#ff4d4f',
            otherColorRigth: '#ffa39e',
            otherBgColor: 'rgba(255, 77, 79, 0.06)',
            color: '#ff4d4f',
        },
    },
]

/* ---------------- 基础图形 ---------------- */

export const SHAPE_THEMES = [
    {
        value: 'tech',
        label: '科技蓝',
        thumb: 'shape',
        colors: ['rgba(0, 194, 255, 0.18)', '#00c2ff', '#7ee6ff'],
        bg: '#061426',
        style: {
            backgroundColor: 'rgba(0, 194, 255, 0.18)',
            borderColor: '#00c2ff',
            borderWidth: 1,
            borderStyle: 'solid',
            color: '#dcefff',
        },
    },
    {
        value: 'green',
        label: '青绿',
        thumb: 'shape',
        colors: ['rgba(66, 227, 193, 0.18)', '#42e3c1', '#9dfbd8'],
        bg: '#04180f',
        style: {
            backgroundColor: 'rgba(66, 227, 193, 0.18)',
            borderColor: '#42e3c1',
            borderWidth: 1,
            borderStyle: 'solid',
            color: '#dcfff2',
        },
    },
    {
        value: 'violet',
        label: '紫金',
        thumb: 'shape',
        colors: ['rgba(168, 107, 255, 0.2)', '#ffd166', '#a86bff'],
        bg: '#150d2b',
        style: {
            backgroundColor: 'rgba(168, 107, 255, 0.2)',
            borderColor: '#ffd166',
            borderWidth: 1,
            borderStyle: 'solid',
            color: '#efe6ff',
        },
    },
    {
        value: 'red',
        label: '暗红',
        thumb: 'shape',
        colors: ['rgba(255, 77, 79, 0.2)', '#ff4d4f', '#ffa39e'],
        bg: '#1b0708',
        style: {
            backgroundColor: 'rgba(255, 77, 79, 0.2)',
            borderColor: '#ff4d4f',
            borderWidth: 1,
            borderStyle: 'solid',
            color: '#ffe1e1',
        },
    },
]

// 直线只有一根线,预设就是换个颜色
export const LINE_STYLES = FRAME_THEMES.map(item => ({
    value: item.value,
    label: item.label,
    thumb: 'deco',
    colors: item.colors,
    bg: item.bg,
    style: {
        backgroundColor: item.style.color,
    },
}))

/* ---------------- 文字 ---------------- */
export const TEXT_STYLES = [
    {
        value: 'title',
        label: '大标题',
        thumb: 'text',
        colors: ['#ffffff', '#00c2ff'],
        bg: '#061426',
        style: {
            fontSize: '32',
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: 2,
            lineHeight: '1.4',
            textAlign: 'center',
        },
    },
    {
        value: 'subtitle',
        label: '副标题',
        thumb: 'text',
        colors: ['#bcd8ea', '#5c8fae'],
        bg: '#061426',
        style: {
            fontSize: '18',
            fontWeight: 500,
            color: '#bcd8ea',
            letterSpacing: 1,
            lineHeight: '1.4',
            textAlign: 'center',
        },
    },
    {
        value: 'number',
        label: '数据值',
        thumb: 'text',
        colors: ['#ffd166', '#8a6a1f'],
        bg: '#1b1205',
        style: {
            fontSize: '40',
            fontWeight: 700,
            color: '#ffd166',
            letterSpacing: 1,
            lineHeight: '1.2',
            textAlign: 'center',
        },
    },
    {
        value: 'note',
        label: '说明文字',
        thumb: 'text',
        colors: ['#9fb3c4', '#4d6373'],
        bg: '#0d1620',
        style: {
            fontSize: '12',
            fontWeight: 400,
            color: '#9fb3c4',
            letterSpacing: 0,
            lineHeight: '1.6',
            textAlign: 'left',
        },
    },
]

/* ---------------- 时间 ---------------- */

export const TIME_STYLES = [
    {
        value: 'tech',
        label: '科技蓝',
        thumb: 'text',
        colors: ['#00c2ff', '#0a2a4a'],
        bg: '#061426',
        style: { color: '#00c2ff', fontSize: '18', backgroundColor: 'rgba(0, 194, 255, 0.08)' },
    },
    {
        value: 'green',
        label: '青绿',
        thumb: 'text',
        colors: ['#42e3c1', '#08231c'],
        bg: '#04180f',
        style: { color: '#42e3c1', fontSize: '18', backgroundColor: 'rgba(66, 227, 193, 0.08)' },
    },
    {
        value: 'gold',
        label: '金色',
        thumb: 'text',
        colors: ['#ffd166', '#2b1d00'],
        bg: '#1b1205',
        style: { color: '#ffd166', fontSize: '18', backgroundColor: 'rgba(255, 209, 102, 0.10)' },
    },
    {
        value: 'light',
        label: '纯白',
        thumb: 'text',
        colors: ['#ffffff', '#2b3547'],
        bg: '#111821',
        style: { color: '#ffffff', fontSize: '18', backgroundColor: 'rgba(255, 255, 255, 0.06)' },
    },
]

/* ---------------- 按钮 ---------------- */

export const BUTTON_STYLES = [
    {
        value: 'tech',
        label: '科技蓝',
        thumb: 'button',
        colors: ['#1877ff', '#ffffff'],
        bg: '#061426',
        style: {
            backgroundColor: '#1877ff',
            color: '#ffffff',
            borderColor: '#1877ff',
            borderWidth: 1,
            borderRadius: '4px',
        },
    },
    {
        value: 'green',
        label: '青绿',
        thumb: 'button',
        colors: ['#16a085', '#ffffff'],
        bg: '#04180f',
        style: {
            backgroundColor: '#16a085',
            color: '#ffffff',
            borderColor: '#42e3c1',
            borderWidth: 1,
            borderRadius: '4px',
        },
    },
    {
        value: 'gold',
        label: '金色',
        thumb: 'button',
        colors: ['#ffd166', '#2b1d00'],
        bg: '#1b1205',
        style: {
            backgroundColor: '#ffd166',
            color: '#2b1d00',
            borderColor: '#ffd166',
            borderWidth: 1,
            borderRadius: '4px',
        },
    },
    {
        value: 'ghost',
        label: '描边',
        thumb: 'button',
        colors: ['transparent', '#00c2ff'],
        bg: '#061426',
        style: {
            backgroundColor: 'transparent',
            color: '#00c2ff',
            borderColor: '#00c2ff',
            borderWidth: 1,
            borderRadius: '4px',
        },
    },
]

/* ---------------- 表格 ---------------- */

export const TABLE_THEMES = [
    {
        value: 'tech',
        label: '科技蓝',
        thumb: 'table',
        colors: ['#0e3f66', '#7ee6ff'],
        bg: '#061426',
        style: {
            backgroundColor: 'rgba(6, 26, 46, 0.85)',
            color: '#dcefff',
            borderColor: 'rgba(0, 194, 255, 0.35)',
        },
    },
    {
        value: 'green',
        label: '青绿',
        thumb: 'table',
        colors: ['#0f4a3c', '#9dfbd8'],
        bg: '#04180f',
        style: {
            backgroundColor: 'rgba(4, 24, 15, 0.85)',
            color: '#dcfff2',
            borderColor: 'rgba(66, 227, 193, 0.35)',
        },
    },
    {
        value: 'violet',
        label: '紫金',
        thumb: 'table',
        colors: ['#3a2566', '#ffd166'],
        bg: '#150d2b',
        style: {
            backgroundColor: 'rgba(21, 13, 43, 0.85)',
            color: '#efe6ff',
            borderColor: 'rgba(255, 209, 102, 0.35)',
        },
    },
    {
        value: 'light',
        label: '浅色',
        thumb: 'table',
        colors: ['#e8eef5', '#3d4a5c'],
        bg: '#ffffff',
        style: {
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            color: '#2c3a4b',
            borderColor: 'rgba(0, 0, 0, 0.12)',
        },
    },
]
