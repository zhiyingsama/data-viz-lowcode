<template>
    <div class="fillcontain">
        <page-head
            title="操作日志"
            desc="记录账号登录情况；筛选支持用户名 / IP / 浏览器，以及日期范围"
        />
        <div class="contain">
            <search-item @searchList="getUserList" />
            <div class="table_container">
                <el-table
                    v-loading="loading"
                    :data="tableData"
                    border
                    stripe
                    highlight-current-row
                    header-cell-class-name="table-header-class"
                    style="width: 100%;"
                >
                    <el-table-column
                        property="userName"
                        width="140"
                        label="用户名"
                        align="center"
                    />
                    <el-table-column
                        property="ip"
                        width="150"
                        label="IP"
                        align="center"
                    />
                    <el-table-column
                        property="browser"
                        width="150"
                        label="浏览器"
                        align="center"
                    />
                    <el-table-column
                        property="status"
                        width="110"
                        label="结果"
                        align="center"
                    />
                    <el-table-column property="loginTime" label="时间" align="center" />
                </el-table>
                <pagination
                    :page-total="pageTotal"
                    @handleCurrentChange="handleCurrentChange"
                    @handleSizeChange="handleSizeChange"
                />
            </div>
        </div>
    </div>
</template>

<script>
import { getLog } from '@/api/user'
import SearchItem from './components/searchItem'
import Pagination from '@/components/pagination'
import PageHead from '@/components/PageHead'

export default {
    components: {
        SearchItem,
        Pagination,
        PageHead,
    },
    data() {
        return {
            tableData: [],
            isShow: false,
            loading: true,
            pageTotal: 0,
            searchData: {
                pageNo: 1,
                pageSize: 10,
                key: '',
                // 空表示不限日期；用户点「筛选」时才用日期控件的范围
                start: '',
                end: '',
            },
            dialogFormVisible: false,
        }
    },
    created() {},
    mounted() {
        this.getUserList()
    },
    methods: {
    // 查询
        getUserList(data) {
            const fmt = (value) => {
                if (!value) {
                    return ''
                }
                const d = value instanceof Date ? value : new Date(value)
                if (Number.isNaN(d.getTime())) {
                    return ''
                }
                const pad = n => String(n).padStart(2, '0')
                return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
            }
            if (data) {
                this.searchData.key = data.us
                this.searchData.start = fmt(data.value && data.value[0])
                this.searchData.end = fmt(data.value && data.value[1])
            }
            const para = { ...this.searchData }
            getLog(para).then((res) => {
                this.loading = false
                this.pageTotal = res.total
                this.tableData = res.data
            })
        },
        // 每页多少条切换
        handleSizeChange(pageSize) {
            this.searchData.pageSize = pageSize
            this.getUserList()
        },
        // 上下分页
        handleCurrentChange(page) {
            this.searchData.pageNo = page
            this.getUserList()
        },
    },
}
</script>

<style lang="scss" scoped>
.fillcontain {
    padding-bottom: 0;
}

.contain {
    padding: 14px 16px 4px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);
}

.pagination {
    padding: 10px 20px;
    text-align: right;
}
</style>
