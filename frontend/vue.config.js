const CompressionPlugin = require('compression-webpack-plugin')

// const isProd = process.env.NODE_ENV === 'production'

module.exports = {
    publicPath: './',
    outputDir: './dist',
    assetsDir: 'static',
    filenameHashing: true, // false 来关闭文件名哈希
    lintOnSave: false, // 关闭eslint
    // 打包时不生成.map文件
    productionSourceMap: false,

    // 开发服务器：关掉编译进度插件。
    // vue-cli 默认给 dev server 挂了 progress-webpack-plugin，编译时会在窗口里
    // 一路刷 [3%] setup (watch run)、[7%] setup (compile)… 两百多行，
    // 看着像「在加载一堆看不懂的东西」，其实只是进度条。
    devServer: {
        client: {
            progress: false,
        },
    },

    // 两个打包入口:
    //   index  —— 编辑器 + 管理后台,即原来的整个应用
    //   viewer —— 导出大屏用的只读查看器,不带路由和编辑器
    //
    // 必须显式写 index,否则 vue-cli 会按默认模板处理,产物结构会变。
    pages: {
        index: {
            entry: 'src/main.js',
            template: 'public/index.html',
            filename: 'index.html',
            title: 'Data Viz',
        },
        viewer: {
            entry: 'src/viewer/main.js',
            template: 'public/viewer.html',
            filename: 'viewer.html',
            title: '大屏',
        },
    },

    configureWebpack: () => {
        // 只在 build 时生成 .gz。dev server 也会走一遍 compilation，
        // 在开发时压缩 4MB+ 的 bundle 纯属白烧 CPU，直接跳过。
        if (process.env.NODE_ENV !== 'production') return {}

        return {
            plugins: [
                new CompressionPlugin({
                    test: /\.js$|\.html$|\.css$|\.jpg$|\.jpeg$|\.png/, // 需要压缩的文件类型
                    threshold: 5120, // 归档需要进行压缩的文件大小最小值，这个对 10K 以上的进行压缩
                    deleteOriginalAssets: false, // 是否删除原文件
                }),
            ],
        }
    },
}
