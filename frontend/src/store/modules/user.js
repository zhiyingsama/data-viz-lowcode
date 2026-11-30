import * as mUtils from '@/utils/mUtils'

// 注意:这一版不从 Cookies 取 token 了。
// login.vue 写的是 window.sessionStorage,axios.js 也从 sessionStorage 读,
// 唯独这里原来写的 getToken('Token') 读的是 Cookies —— 两边对不上,
// 导致 token 恒为空字符串,store 里的登录态从来没生效过。统一用 sessionStorage。
function readSession(key) {
    const v = window.sessionStorage.getItem(key)
    if (v === null || v === '' || v === 'undefined') {
        return ''
    }
    return v
}

const user = {
    state: {
        name: '',
        avatar: '',
        token: readSession('Token'),
        roles: [],
        browserHeaderTitle: mUtils.getStore('browserHeaderTitle') || '企业级指标化看板解决方案',
    },
    getters: {
        token: state => state.token,
        roles: state => state.roles,
        avatar: state => state.avatar,
        name: state => state.name,
        browserHeaderTitle: state => state.browserHeaderTitle,
    },
    mutations: {
        SET_ROLES: (state, roles) => {
            state.roles = roles
        },
        SET_TOKEN: (state, token) => {
            state.token = token
        },
        SET_BROWSERHEADERTITLE: (state, action) => {
            state.browserHeaderTitle = action.browserHeaderTitle
        },
        SET_NAME: (state, name) => {
            state.name = name
        },
        SET_AVATAR: (state, avatar) => {
            state.avatar = avatar
        },
    },
    actions: {
        // 登出。原来是个空函数 —— 按钮点了什么都不会发生。
        // 现在清掉 sessionStorage 里所有登录态并回到登录页。
        LogOut({ commit }) {
            return new Promise((resolve) => {
                window.sessionStorage.removeItem('Token')
                window.sessionStorage.removeItem('userName')
                commit('SET_TOKEN', '')
                commit('SET_NAME', '')
                resolve()
            })
        },
        // 登录成功后写入登录态。login.vue 调这个,避免散落各处直接操作 sessionStorage。
        SetLoginInfo({ commit }, { token, userName }) {
            window.sessionStorage.setItem('Token', token)
            window.sessionStorage.setItem('userName', userName)
            commit('SET_TOKEN', token)
            commit('SET_NAME', userName)
        },
    },
}

export default user
