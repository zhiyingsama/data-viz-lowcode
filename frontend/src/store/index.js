import user from './modules/user'
import edit from './modules/edit'
import menu from './modules/menu'
import Vue from 'vue'
import Vuex from 'vuex'
import animation from './animation'
import compose from './compose'
import contextmenu from './contextmenu'
import copy from './copy'
import event from './event'
import layer from './layer'
import snapshot from './snapshot'
import lock from './lock'

Vue.use(Vuex)

const data = {
    state: {
        ...animation.state,
        ...compose.state,
        ...contextmenu.state,
        ...copy.state,
        ...event.state,
        ...layer.state,
        ...snapshot.state,
        ...lock.state,

        editMode: 'edit', // 编辑器模式 edit preview
        canvasStyleData: {
            // 页面全局数据
            width: 1920,
            height: 1080,
            scale: 100,
            color: '#000',
            opacity: 1,
            background: 'rgba(0, 0, 0, 0)',
            fontSize: 14,
            backgroundColor: '#000',
            url: '', // 画布背景图。旧版写死了已删除的 xingkong.png，现在留空走纯色
        },
        isInEdiotr: false, // 是否在编辑器中，用于判断复制、粘贴组件时是否生效，如果在编辑器外，则无视这些操作
        componentData: [], // 画布组件数据
        curComponent: null,
        curComponentIndex: null,
        // 点击画布时是否点中组件，主要用于取消选中组件用。
        // 如果没点中组件，并且在画布空白处弹起鼠标，则取消当前组件的选中状态
        isClickComponent: false,
        theme: 'dark', // dark  light
    },
    mutations: {
        ...animation.mutations,
        ...compose.mutations,
        ...contextmenu.mutations,
        ...copy.mutations,
        ...event.mutations,
        ...layer.mutations,
        ...snapshot.mutations,
        ...lock.mutations,

        setClickComponentStatus(state, status) {
            state.isClickComponent = status
        },

        setEditMode(state, mode) {
            state.editMode = mode
        },

        setInEditorStatus(state, status) {
            state.isInEdiotr = status
        },

        setCanvasStyle(state, style) {
            state.canvasStyleData = style
        },

        setCurComponent(state, { component, index }) {
            state.curComponent = component
            state.curComponentIndex = index
        },

        setShapeStyle({ curComponent }, { top, left, width, height, rotate }) {
            if (!curComponent || !curComponent.style) return

            // 只写有限数值。以前是 if (top)，有两个毛病：
            //   1. 0 是假值，拖到最上边(或最左边)永远写不进去；
            //   2. NaN 也会被当成「没传」跳过，可只要 style.top 里已经是 NaN
            //      (分辨率换算 / 拆分组合 / 手改过的数据都可能产生)，
            //      Shape 里 startTop = Number(NaN) = NaN，纵向增量恒为 NaN，
            //      表现就是「图表只能左右移动，不能上下移动」。
            // 这里统一 Number() 兜一层，非有限值直接丢弃，绝不写进 style。
            const patch = { top, left, width, height, rotate }
            Object.keys(patch).forEach((key) => {
                const value = patch[key]
                if (value === undefined || value === null || value === '') return
                const num = Number(value)
                if (!Number.isFinite(num)) return
                curComponent.style[key] = Math.round(num)
            })
        },

        setShapeSingleStyle({ curComponent }, { key, value }) {
            curComponent.style[key] = value
        },

        setComponentData(state, componentData = []) {
            Vue.set(state, 'componentData', componentData)
        },

        addComponent(state, { component, index }) {
            if (index !== undefined) {
                state.componentData.splice(index, 0, component)
            } else {
                state.componentData.push(component)
            }
        },

        deleteComponent(state, index) {
            if (index === undefined) {
                index = state.curComponentIndex
            }

            if (index == state.curComponentIndex) {
                state.curComponentIndex = null
                state.curComponent = null
            }

            if (/\d/.test(index)) {
                state.componentData.splice(index, 1)
            }
        },
    },
    modules: {
        user,
        edit,
        menu,
    },
}
export default new Vuex.Store(data)
