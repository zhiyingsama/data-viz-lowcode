<template>
    <div class="code-edit">
        <div class="code-edit__title">
            <span>图表代码</span>
            <el-button type="text" @click="dialogVisible = true">放大编辑</el-button>
        </div>
        <el-input v-model="code" type="textarea" :rows="12" placeholder="从 https://echarts.apache.org/examples/zh/index.html 复制 option 粘贴到这里" />
        <div class="code-edit__msg">
            <span v-if="errMsg" style="color: #f56c6c">{{ errMsg }}</span>
            <span v-else style="color: #67c23a">JSON 格式正确</span>
        </div>
        <el-dialog v-dialogDrag title="图表代码" :visible.sync="dialogVisible" width="70%" append-to-body>
            <el-input v-model="code" type="textarea" :rows="24" placeholder="粘贴 ECharts option(JSON 对象)" />
            <div class="code-edit__msg">
                <span v-if="errMsg" style="color: #f56c6c">{{ errMsg }}</span>
                <span v-else style="color: #67c23a">JSON 格式正确</span>
            </div>
            <div slot="footer">
                <el-button size="mini" @click="dialogVisible = false">关闭</el-button>
            </div>
        </el-dialog>
    </div>
</template>

<script>
export default {
    name: 'EChartsCodeEdit',
    data() {
        return {
            dialogVisible: false,
        }
    },
    computed: {
        // 直接引用 store 里的 propValue.code,v-model 写入即生效,和 charEdit 同一套写法
        code: {
            get() {
                const cur = this.$store.state.curComponent
                return (cur && cur.propValue && cur.propValue.code) || ''
            },
            set(val) {
                const cur = this.$store.state.curComponent
                if (!cur || !cur.propValue) {
                    return
                }
                this.$set(cur.propValue, 'code', val)
            },
        },
        // 实时校验,让用户知道自己贴的是不是合法 JSON,而不是在画布上看一片空白
        errMsg() {
            const code = this.code.trim()
            if (!code) {
                return '尚未填写图表代码'
            }
            try {
                JSON.parse(code)
            } catch (e) {
                return 'JSON 解析失败:' + e.message
            }
            return ''
        },
    },
}
</script>

<style lang="scss" scoped>
.code-edit {
    &__title {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    &__msg {
        margin-top: 6px;
        font-size: 12px;
        line-height: 18px;
        word-break: break-all;
    }
}
</style>