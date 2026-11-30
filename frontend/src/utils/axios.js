import axios from 'axios'
import { Message, MessageBox } from 'element-ui'
import router from '@/router'
import store from '../store'
import { getToken } from '@/utils/auth'

// 后端地址只在这里写一次，下面两个实例都会跟着变。
//
// 取值优先级：
//   1. 构建时注入的 VUE_APP_API_BASE_URL（GitHub Actions / 线上构建用）
//   2. 本地开发回落到 6166
// 末尾统一补一个斜杠，避免拼成 https://xxx.comdata/catalogs。
const BASE_URL = `${String(
    process.env.VUE_APP_API_BASE_URL || 'http://localhost:6166/',
).replace(/\/+$/, '')}/`

// 创建axios实例
const service = axios.create({
    // baseURL: 'http://8.129.212.181:6166', // api的base_url
    baseURL: BASE_URL, // api的base_url
    timeout: 5000, // 请求超时时间
})
// request拦截器
service.interceptors.request.use(
    (config) => {
        if (window.sessionStorage.getItem('Token')) {
            config.headers = {
                token: window.sessionStorage.getItem('Token'), // 携带权限参数
                userName: window.sessionStorage.getItem('userName'),
            }
        }
        return config
    },
    (error) => {
        Promise.reject(error)
    },
)

// respone拦截器
service.interceptors.response.use(
    (response) => {
        /**
         * code:200,接口正常返回;
         */
        const res = response.data
        if (res.code !== 200) {
            Message({
                message: res.msg,
                type: 'error',
                duration: 5 * 1000,
            })
            // 根据服务端约定的状态码：5001:非法的token; 5002:其他客户端登录了; 5004:Token 过期了;
            if (res.code === 502) {
                MessageBox.confirm('你已被登出，可以取消继续留在该页面，或者重新登录', '确定登出', {
                    confirmButtonText: '重新登录',
                    cancelButtonText: '取消',
                    type: 'warning',
                }).then(() => {
                    router.replace('/login')
                })
            }
            // eslint-disable-next-line prefer-promise-reject-errors
            return Promise.reject('error')
        } // res.code === 200,正常返回数据
        return response.data
    },
    (error) => {
        Message({
            message: error.message,
            type: 'error',
            duration: 5 * 1000,
        })
        return Promise.reject(error)
    },
)

export default service

/**
 * 长耗时接口专用实例（AI 分析、爬虫抓取在用）。
 *
 * 为什么不复用上面那个：
 *   1. 默认实例 timeout 只有 5 秒，而 AI 分析一次要 10~60 秒、爬虫全量抓 5 个榜
 *      要 15~40 秒，必超时；
 *   2. 默认拦截器里 `code === 502` 会弹「你已被登出」并跳登录页，
 *      那是登录态失效的约定，上游模型挂了不能用这个码，否则会把人踢出去。
 * 这里只做一件事：code !== 200 时把 msg 包成 Error 抛出，展示交给调用方。
 */
export const longService = axios.create({
    baseURL: BASE_URL,
    timeout: 120000,
})

longService.interceptors.response.use(
    (response) => {
        const res = response.data
        if (res.code !== 200) {
            return Promise.reject(new Error(res.msg || `请求失败(${res.code})`))
        }
        return res
    },
    (error) => Promise.reject(new Error(error.message || '网络异常，请确认后端已启动')),
)
