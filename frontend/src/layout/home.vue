<template>
    <div class="home admin rflex" :class="{ 'is-night': night }">
        <left-menu />
        <div
            ref="menu_right"
            class="menu_right wflex el-scrollbar"
            :style="{ left: sidebar.width + 'px' }"
        >
            <head-nav :night="night" @toggle-night="toggleNight" />
            <div ref="menu_content" class="menu_content">
                <router-view /><!--页面渲染入口-->
            </div>
            <backTop :ele="$refs.menu_right" />
        </div>
    </div>
</template>
<script>
import { mapGetters } from 'vuex'

import HeadNav from './headNav.vue'
import LeftMenu from './leftMenu.vue'
import backTop from '@/components/backTop'

export default {
    name: 'Home',
    components: {
        HeadNav,
        LeftMenu,
        backTop,
    },
    data() {
        return {
            // 日夜模式只在本次会话里有效，不落盘：刷新后回到日间
            night: false,
        }
    },
    computed: {
        ...mapGetters(['sidebar']),
    },
    watch: {
        /**
         * 夜间 token 挂在 body.is-night 上，而不是这个 div 上 ——
         * Element 的弹窗 / 下拉 / 消息框都 append 到 body，只有挂在 body
         * 才能让它们跟着翻面（它们读不到 .admin 里的变量）。
         */
        night(v) {
            document.body.classList.toggle('is-night', v)
        },
    },
    beforeDestroy() {
        document.body.classList.remove('is-night')
    },
    methods: {
        toggleNight() {
            this.night = !this.night
        },
    },
}
</script>
<style scoped lang="scss">
.home {
    .menu_right {
        overflow: auto;
        position: absolute;
        right: 0;
        top: 0;
        bottom: 0;
        background: var(--dv-bg);
        transition: left .18s ease, background .24s ease;

        .menu_content {
            position: relative;
            margin-top: 64px;
            width: 100%;
            background: var(--dv-bg);
            transition: background .24s ease;
        }
    }
}
</style>
