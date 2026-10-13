<template>
    <div class="dv-config-edit">
        <div class="dv-config-edit__title">
            <span>组件配置</span>
            <el-button type="text" @click="dialogVisible = true">放大编辑</el-button>
        </div>
        <el-input v-model="code" type="textarea" :rows="12" placeholder="DataV 组件的 config 对象(JSON)" />
        <div class="dv-config-edit__msg">
            <span v-if="errMsg" style="color: #f56c6c">{{ errMsg }}</span>
            <span v-else style="color: #67c23a">JSON 格式正确</span>
        </div>
        <el-dialog v-dialogDrag title="组件配置" :visible.sync="dialogVisible" width="70%" append-to-body>
            <el-input v-model="code" type="textarea" :rows="24" placeholder="DataV 组件的 config 对象(JSON)" />
            <div class="dv-config-edit__msg">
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
    name: 'DvConfigEdit',
    data() {
        return {
            dialogVisible: false,
        }
    },
    computed: {
        // 直接引用 store 里的 propValue.config,v-model 写入即生效
        code: {
            get() {
                const cur = this.$store.state.curComponent
                return (cur && cur.propValue && cur.propValue.config) || ''
            },
            set(val) {
                const cur = this.$store.state.curComponent
                if (!cur || !cur.propValue) {
                    return
                }
                this.$set(cur.propValue, 'config', val)
            },
        },
        errMsg() {
            const code = String(this.code).trim()
            if (!code) {
                return '尚未填写配置'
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
.dv-config-edit {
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