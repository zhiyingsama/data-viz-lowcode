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

    configureWebpack: () => ({
        plugins: [
            new CompressionPlugin({
                test: /\.js$|\.html$|\.css$|\.jpg$|\.jpeg$|\.png/, // 需要压缩的文件类型
                threshold: 5120, // 归档需要进行压缩的文件大小最小值，这个对 10K 以上的进行压缩
                deleteOriginalAssets: false, // 是否删除原文件
            }),
        ],
    }),
}
