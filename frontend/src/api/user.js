import request from '@/utils/axios'

// 自用版：用户与权限管理页已删除，本文件只保留仍然被引用的接口。
// 登录/日志/首页统计三处还在用；原先服务于用户管理、角色管理、注册的
// add/update/del/updateState/updateRole/reg/getMailCode 已随之移除。
// 要恢复账号管理功能，先从 git 历史里找回这些函数和对应的后端路由。

export function login(params) {
    return request({
        url: '/user/login',
        method: 'post',
        data: params,
    })
}

export function getLog(reqData) {
    return request({
        url: '/user/log',
        method: 'post',
        data: reqData,
    })
}

export function usercount(reqData) {
    return request({
        url: '/user/usercount',
        method: 'post',
        data: reqData,
    })
}

export function LoginLog(reqData) {
    return request({
        url: '/user/LoginLog',
        method: 'post',
        data: reqData,
    })
}

export function countMonthly(reqData) {
    return request({
        url: '/user/countMonthly',
        method: 'post',
        data: reqData,
    })
}

export function regMonthly(reqData) {
    return request({
        url: '/user/regMonthly',
        method: 'post',
        data: reqData,
    })
}
