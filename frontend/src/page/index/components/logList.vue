<template>
    <div class="logContainer">
        <el-card class="box-card">
            <div slot="header" class="clearfix">
                <a :href="github" target="_blank">
                    <icon-svg icon-class="iconGithub" />
                </a>
                <span>最新100条访问日志：</span>
                <i
                    class="el-icon-refresh"
                    style="font-size: 25px; margin-left: 30px"
                    @click="shauxin"
                ></i>
                <!-- <el-button type="primary">登录</el-button> -->
            </div>
            <div class="logArea el-scrollbar">
                <div v-for="(item, index) in logsData" :key="index" class="item">
                    <p class="timeArea">
                        <span class="title time">{{ item.userName }}</span>
                        <span class="title time" style="color:red">({{ item.status }})</span>
                        <span class="title time">于({{ item.loginTime }})登录</span>
                        <span v-if="item.ip" class="title time">(ip:{{ item.ip }})</span>
                    </p>
                </div>
            </div>
        </el-card>
    </div>
</template>

<script>
import { LoginLog } from '@/api/user'
import { github } from '@/utils/env'

export default {
    name: 'LogList',
    data() {
        return {
            logsData: [],
            github,
            total: 0,
            todayTotal: 0,
        }
    },
    mounted() {
        this.getUserList()
    },
    methods: {
        getUserList() {
            LoginLog({ pageNo: 1, pageSize: 100 }).then((res) => {
                // 后端契约是 { code, msg, data: { list, total, todayTotal } },
                // 不是 { code, msg, data: [...] , total, totalToday }。原来读 res.data
                // 拿到的是那个对象,v-for 于是把 3 个 key 各渲染成一行空日志。
                const { list = [], total = 0, todayTotal = 0 } = res.data || {}
                this.logsData = list
                this.total = total
                this.todayTotal = todayTotal
                // 把统计数抛给首页,首页别再去抢 sessionStorage(那是异步写的,会踩空)
                this.$emit('stats', { total, todayTotal })
            })
        },
        shauxin() {
            this.getUserList()
        },
    },
}
</script>

<style lang="scss" scoped>
.logContainer {
  padding: 10px;
  background: #fff;
  box-sizing: border-box;
  // height: 470px;
  max-height: 570px;
  overflow: hidden;
  border-radius: 6px;
  .logArea {
    overflow: auto;
    height: 570px;
  }
  .item {
    .title {
      font-size: 13px;
    }
    .time {
      color: #87de75;
    }
    .logContent {
      .logUl {
        padding-left: 30px;
        li {
          font-size: 12px;
          list-style: disc;
          line-height: 20px;
        }
      }
    }
  }
}
.clearfix:before,
.clearfix:after {
  display: table;
  content: "";
}

.clearfix:after {
  clear: both;
}
</style>
