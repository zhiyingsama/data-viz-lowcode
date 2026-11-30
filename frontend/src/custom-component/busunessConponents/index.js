// 公共样式
export const commonStyle = {
    rotate: 0,
    opacity: 1,
}
const requestObj = {
    method: 'GET',
    data: [],
    url: '',
    series: false, // 是否定时发送请求
    time: 1000, // 定时更新时间
    paramType: '', // string object array
    requestCount: 0, // 请求次数限制，0 为无限
    ifCheck: false, // 是否立即生效

}

export const commonAttr = {
    animations: [],
    events: {},
    groupStyle: {}, // 当一个组件成为 Group 的子组件时使用
    isLock: false, // 是否锁定组件
    collapseName: '', // 编辑组件时记录当前使用的是哪个折叠面板，再次回来时恢复上次打开的折叠面板，优化用户体验
    linkage: {
        duration: 0, // 过渡持续时间
        data: [
            // 组件联动
            {
                id: '', // 联动的组件 id
                label: '', // 联动的组件名称
                event: '', // 监听事件
                style: [{ key: '', value: '' }], // 监听的事件触发时，需要改变的属性
            },
        ],
    },
}

// 图表
const eCharts = [
    {
        component: 'Chart',
        propValue: {
            data: {
                direction: true, // 竖向柱形图true ,横向false
                x: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                request: JSON.parse(JSON.stringify(requestObj)),
                cancelRequest: null, // 用于组件销毁是停止自动请求
                editableTabs: [
                    {
                        name: '柱形图1',
                        index: '1',
                        type: 'bar',
                        itemStyle: {
                            color: '',
                            barBorderRadius: [0, 0, 0, 0],
                        },       
                        barGap: 0,
                        barWidth: 0,
                        data: [2.0, 4.9, 7.0, 23.2, 25.6, 76.7, 135.6, 162.2, 32.6, 20.0, 6.4, 3.3],
                        request: JSON.parse(JSON.stringify(requestObj)),
                        cancelRequest: null,
                        markPoint: {
                            data: [],
                        },
                        markLine: {
                            data: [],
                        },
                    },
                ],
            },
            style: {
                // 背景颜色
                backgroundColor: '',
                // 图例
                legend: {
                    top: 10,
                    data: ['柱形图1'],
                    textStyle: {
                        color: '#fff',
                        fontSize: 12,
                        fontWeight: 500,
                    },
                },
                // 标题
                title: {
                    text: '',
                    top: 20,
                    left: 20,
                    textStyle: {
                        color: '#fff',
                        fontSize: 14,
                        fontWeight: 500,
                    },
                    
                },  
                // 让图表占满容器,上下左右边距
                grid: {
                    top: 80,
                    left: 60,
                    right: 60,
                    bottom: 40,
                },
                // 提示框取默认值，即鼠标移动到柱状图会显示内容
                tooltip: {
                    trigger: 'axis', // 触发类型；轴触发，axis则鼠标hover到一条柱状图显示全部数据，item则鼠标hover到折线点显示相应数据，
                    axisPointer: { // 坐标轴指示器，坐标轴触发有效，
                        type: 'cross', // 默认为line，line直线，cross十字准星，shadow阴影
                        crossStyle: {
                            color: '#fff',
                        },
                    },
                },
                // x轴
                xAxis: {
                    type: 'category',
                    // data: [],
                    // 坐标轴刻度居中
                    axisTick: {
                        alignWithLabel: true,
                    },
                    // //x轴样式
                    axisLine: {
                        lineStyle: {
                            color: '#5390ce',
                        },
                    },
                    // // x轴的字体样式
                    axisLabel: {
                        textStyle: {
                            color: '#5390ce',
                            fontSize: 10,
                        },
                    },
                },
                // y轴
                yAxis: {
                    type: 'value',
                    // y轴分割线类型
                    splitLine: {
                        show: true,
                        lineStyle: {
                            type: 'dashed', // 虚线
                            color: '#165c9e',
                        },
                    },
                    axisLine: {
                        lineStyle: {
                            color: 'red',
                        },
                    },
                    // //最大值
                    max: 'dataMax',
                    min: 10,
                    // //分割线刻度
                    // interval: 'auto',
                    // y轴的字体样式
                    axisLabel: {
                        textStyle: {
                            color: '#5390ce',
                            fontSize: '14',
                        },
                    },
                },
                // 数据区域缩放：滚轮放大 / 底部滚动条，开关在「图表设置 → 图表公共样式」
                dataZoom: {
                    enabled: false, // 滚轮缩放、按住拖动平移
                    slider: false, // 底部滚动条
                    start: 0, // 默认显示区间的起点(%)
                    end: 100, // 默认显示区间的终点(%)
                },

            },
            stripe: true,
            thBold: true,
        },
        label: '柱形/折线图',
        icon: 'shangwutubiao-',
        style: {
            width: 700,
            height: 500,           
        },
    },
    {
        component: 'Pie',
        propValue: 
        {
            request: JSON.parse(JSON.stringify(requestObj)),
            // 背景颜色
            backgroundColor: '',
            title: {
                text: '',
                left: 'center',
                textStyle: {
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 500,
                },
            },
            tooltip: {
                trigger: 'item',
            },
            legend: {
                orient: 'vertical',
                left: 'left',
                textStyle: {
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 500,
                },
            },
            series: [
                {                       
                    type: 'pie',
                    top: '10%',
                    left: '10%',
                    roseType: '', // 南丁格尔图
                    radius: '60%',
                    color: ['#ff0000', '#00ff00', '#0000ff', '#9FE6B8', '#FFDB5C'],
                    data: [
                        { value: 1048, name: 'Search Engine' },
                        { value: 735, name: 'Direct' },
                        { value: 580, name: 'Email' },
                        { value: 484, name: 'Union Ads' },
                        { value: 300, name: 'Video Ads' },
                    ],
                    avoidLabelOverlap: false,
                    label: {
                        // echarts饼图内部显示百分比设置
                        show: true,
                        position: 'outside', // outside 外部显示  inside 内部显示
                        formatter: false,
                        color: '#ffffff', // 颜色
                        fontSize: 12, // 字体大小
                    },
                    emphasis: {
                        itemStyle: {
                            shadowBlur: 10,
                            shadowOffsetX: 0,
                            shadowColor: 'rgba(0, 0, 0, 0.5)',
                        },
                    },
                },
            ],
        },
        
        label: '饼图',
        icon: 'bingtu',
        style: {
            width: 400,
            height: 400,           
        },
    },
    {
        component: 'PieY',
        propValue: 
        {
            request: JSON.parse(JSON.stringify(requestObj)),
            // 背景颜色
            backgroundColor: '',
            title: {
                text: '',
                left: 'center',
                textStyle: {
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 500,
                },
            },
            tooltip: {
                trigger: 'item',
            },
            legend: {
                orient: 'vertical',
                left: 'left',
                textStyle: {
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 500,
                },
            },
            series: [
                {                       
                    type: 'pie',
                    top: '10%',
                    left: '10%',
                    roseType: '', // 南丁格尔图
                    radius: ['40%', '66%'],
                    color: ['#ff0000', '#00ff00', '#0000ff', '#9FE6B8', '#FFDB5C'],
                    data: [
                        { value: 1048, name: 'Search Engine' },
                        { value: 735, name: 'Direct' },
                        { value: 580, name: 'Email' },
                        { value: 484, name: 'Union Ads' },
                        { value: 300, name: 'Video Ads' },
                    ],
                    avoidLabelOverlap: false,
                    label: {
                        show: false,
                        position: 'center',
                        formatter: false,
                        color: '#ffffff', // 颜色
                        fontSize: 12, // 字体大小
                    },
                    labelLine: {
                        show: false,
                    },
                    emphasis: {
                        label: {
                            show: true,
                            fontSize: '20',
                            fontWeight: 'bold',
                        },
                    },
                },
            ],
        },
        
        label: '圆环图',
        icon: 'yuanhuantu',
        style: {
            width: 400,
            height: 400,           
        },
    },
    {
        component: 'AnimationText',
        propValue: 
        {
            // request: JSON.parse(JSON.stringify(requestObj)),
            // 背景颜色
            // backgroundColor: '',
            graphic: {
                elements: [
                    {
                        type: 'text',
                        left: 'center',
                        top: 'center',
                        style: {
                            text: 'Apache ECharts',
                            fontSize: 40,
                            fontWeight: 'bold',
                            lineDash: [0, 200],
                            lineDashOffset: 0,
                            fill: 'transparent',
                            stroke: '#fff',
                            lineWidth: 1,
                        },
                        keyframeAnimation: {
                            duration: 3000,
                            loop: true,
                            keyframes: [
                                {
                                    percent: 0.3,
                                    style: {
                                        fill: 'transparent',
                                        lineDashOffset: 200,
                                        lineDash: [200, 0],
                                    },
                                },
                                {
                                    // Stop for a while.
                                    percent: 0.2,
                                    style: {
                                        fill: 'transparent',
                                    },
                                },
                                {
                                    percent: 1,
                                    style: {
                                        fill: 'red',
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        },
        
        label: '文字动画',
        icon: '2dongtaiwenzi',
        style: {
            width: 500,
            height: 80,           
        },
    },
    {
        component: 'calendarPie',
        propValue: 
        {
            // request: JSON.parse(JSON.stringify(requestObj)),
            // 背景颜色
            // backgroundColor: '',
            graphic: {
                elements: [
                    {
                        type: 'text',
                        left: 'center',
                        top: 'center',
                        style: {
                            text: 'Apache ECharts',
                            fontSize: 40,
                            fontWeight: 'bold',
                            lineDash: [0, 200],
                            lineDashOffset: 0,
                            fill: 'transparent',
                            stroke: '#fff',
                            lineWidth: 1,
                        },
                        keyframeAnimation: {
                            duration: 3000,
                            loop: true,
                            keyframes: [
                                {
                                    percent: 0.3,
                                    style: {
                                        fill: 'transparent',
                                        lineDashOffset: 200,
                                        lineDash: [200, 0],
                                    },
                                },
                                {
                                    // Stop for a while.
                                    percent: 0.2,
                                    style: {
                                        fill: 'transparent',
                                    },
                                },
                                {
                                    percent: 1,
                                    style: {
                                        fill: 'red',
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        },
        
        label: '日历饼图',
        icon: 'rili',
        style: {
            width: 800,
            height: 700,
        },
    },
    {
        component: 'EChartsCode',
        propValue:
        {
            // 直接粘贴 ECharts Examples 站复制的 option,避免为每种图表再写一套表单
            code: JSON.stringify({
                tooltip: { trigger: 'axis' },
                legend: { data: ['系列一', '系列二'] },
                xAxis: { type: 'category', data: ['1月', '2月', '3月', '4月', '5月'] },
                yAxis: { type: 'value' },
                series: [
                    { name: '系列一', type: 'bar', data: [120, 200, 150, 80, 170] },
                    { name: '系列二', type: 'line', data: [100, 150, 120, 60, 140] },
                ],
            }, null, 2),
        },
        label: 'ECharts代码',
        icon: 'shangwutubiao-',
        style: {
            width: 700,
            height: 500,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvDigitalFlop',
            config: JSON.stringify({
                number: [1234567],
                content: '{nt}',
                toFixed: 0,
                textAlign: 'center',
                rowGap: 0,
                style: { fontSize: 30, fill: '#3de7c9' },
            }, null, 2),
        },
        label: '数字翻牌',
        icon: 'shangwutubiao-',
        style: {
            width: 300,
            height: 80,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvScrollBoard',
            config: JSON.stringify({
                header: ['日期', '销售额', '同比'],
                data: [
                    ['2026-01-01', '12800', '+3.2%'],
                    ['2026-01-02', '15400', '+5.7%'],
                    ['2026-01-03', '9800', '-1.4%'],
                    ['2026-01-04', '21600', '+9.1%'],
                    ['2026-01-05', '17300', '+2.8%'],
                ],
                config: {
                    columnWidth: [110, 110, 110],
                    align: ['left', 'right', 'right'],
                    rowHeight: 34,
                    headerHeight: 40,
                    headerBGC: '#1f4f8f',
                    oddRowBGC: '#0b1a3a',
                    evenRowBGC: '#071331',
                    carousel: 'vertical',
                },
                index: true,
            }, null, 2),
        },
        label: '滚动大屏',
        icon: 'shangwutubiao-',
        style: {
            width: 500,
            height: 280,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvScrollRankingBoard',
            config: JSON.stringify({
                data: [
                    { name: '华东大区', value: 9860 },
                    { name: '华北大区', value: 8720 },
                    { name: '华南大区', value: 7430 },
                    { name: '西南大区', value: 6110 },
                    { name: '华中大区', value: 5280 },
                ],
                rowNum: 5,
                waitTime: 2000,
                carousel: 'single',
                unit: '台',
                sort: true,
            }, null, 2),
        },
        label: '滚动排行',
        icon: 'shangwutubiao-',
        style: {
            width: 300,
            height: 300,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvCapsuleChart',
            config: JSON.stringify({
                data: [
                    { name: '一月', value: 82 },
                    { name: '二月', value: 68 },
                    { name: '三月', value: 91 },
                    { name: '四月', value: 57 },
                ],
                unit: '%',
                showValue: false,
            }, null, 2),
        },
        label: '胶囊图',
        icon: 'shangwutubiao-',
        style: {
            width: 400,
            height: 300,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvActiveRingChart',
            config: JSON.stringify({
                data: [
                    { name: '销售额', value: 78 },
                    { name: '新增用户', value: 64 },
                ],
                radius: '50%',
                activeRadius: '55%',
                lineWidth: 20,
                activeTimeGap: 3000,
            }, null, 2),
        },
        label: '活动环图',
        icon: 'shangwutubiao-',
        style: {
            width: 300,
            height: 300,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvConicalColumnChart',
            config: JSON.stringify({
                data: [
                    { name: '一月', value: 42 },
                    { name: '二月', value: 68 },
                    { name: '三月', value: 55 },
                    { name: '四月', value: 91 },
                ],
                showValue: true,
                fontSize: 12,
                textColor: '#fff',
            }, null, 2),
        },
        label: '锥形柱图',
        icon: 'shangwutubiao-',
        style: {
            width: 400,
            height: 280,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvPercentPond',
            config: JSON.stringify({
                value: 66,
                colors: ['#3DE7C9', '#00BAFF'],
                borderWidth: 3,
                borderGap: 3,
                lineDash: [5, 1],
                textColor: '#fff',
            }, null, 2),
        },
        label: '水位计',
        icon: 'shangwutubiao-',
        style: {
            width: 200,
            height: 200,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvWaterLevelPond',
            config: JSON.stringify({
                data: [60, 40, 75],
                shape: 'roundRect',
                waveNum: 3,
                waveHeight: 40,
                waveOpacity: 0.4,
                colors: ['#3DE7C9', '#00BAFF'],
            }, null, 2),
        },
        label: '水位池',
        icon: 'shangwutubiao-',
        style: {
            width: 400,
            height: 200,
        },
    },
    {
        component: 'DvWidget',
        propValue:
        {
            dvTag: 'DvFlylineChart',
            // 注意:relative 默认 true,坐标是 0~100 的相对百分比(左上角 0,0),
            // 不是真实经纬度。用真实经纬度会算出越界的路径,paths 为空,
            // 组件渲染时直接抛 toString 异常。真实经纬度只在你换成真实地图底图时才对。
            config: JSON.stringify({
                // points 必须是 { position: [x, y], text: '城市名' } 对象。
                // mergeConfig 里有两种分支:
                //   item instanceof Array  →  转成 { position: item, text: '' }  ← 名字会丢
                //   否则原样返回 item                                ← text 能生效
                // 写裸坐标数组城市名永远是空字符串,所以这里用对象写法。
                //
                // relative: false —— 坐标直接用像素,不做 width * x 的换算。
                // relative: true 时 DataV 会在 createFlylinePaths 里乘 this.width,
                // 而 mixin 初始化阶段 this.width 还是底图原始像素(1000),
                // 算出来的路径是 13200 这种量级,整张图跑到画布外看不见。
                // 用绝对坐标 + relative:false 最稳,缺点是换底图要重配坐标。
                relative: false,
                points: [
                    { position: [132, 104], text: '北京' },
                    { position: [408, 208], text: '上海' },
                    { position: [348, 304], text: '广州' },
                ],
                // centerPoint 和 points 同一坐标系,relative:false 下也是绝对像素。
                // 但这个组件的宽度会随用户拖动改变,固定像素在改尺寸后就会偏,
                // 所以默认配置给的是 600x400 容器下的值。
                centerPoint: [270, 180],
                k: -0.35,
                line: {
                    color: '#22d3ee',
                    width: 1,
                },
                halo: {
                    show: false,
                    color: '#22d3ee',
                    radius: 24,
                },
                effect: {
                    show: true,
                    period: 4,
                    trailLength: 0.6,
                },
                // 不配 bgImgUrl 时 DvWidget 会用内置网格底图
                lines: [
                    { coords: [[132, 104], [408, 208]] },
                    { coords: [[408, 208], [348, 304]] },
                    { coords: [[348, 304], [270, 180]] },
                ],
            }, null, 2),
        },
        label: '飞线图',
        icon: 'shangwutubiao-',
        style: {
            width: 600,
            height: 400,
        },
    },
    {
        component: 'Map3D',
        label: '3D地图',
        icon: 'shangwutubiao-',
        propValue: {
            presetStyle: 'mapblue', // 当前预设,重开大屏时下拉框回显
            boxWidth: 80, // 地图在三维场景里的宽度,默认 100 容易超出视口,按教程用 80
            boxHeight: 10, // 底座厚度
            regionHeight: 3, // 每个行政区挤出的高度
            roam: true, // 允许鼠标缩放/平移
            color: '#6089d1', // 区域面颜色
            borderColor: '#a9dbff', // 区域描边
            borderWidth: 0.8,
            opacity: 1,
            emphasisColor: '#ddb84c', // 悬停高亮
            labelShow: true, // 区域名称
            labelColor: '#ffffff',
            labelSize: 14,
            labelOpacity: 1,
            distance: 140, // 视角距离
            alpha: 40, // 视角倾斜角
            beta: 0, // 视角旋转角
            autoRotate: false,
            autoRotateSpeed: 6,
            shading: 'lambert', // lambert 柔和 / realistic 写实
            roughness: 0.5, // 粗糙度(仅写实着色有效)
            metalness: 0.2, // 金属度(仅写实着色有效)
            mainLight: 1.2, // 主光强度
            ambientLight: 0.4, // 环境光强度
            lightAlpha: 40, // 光照水平角
            lightBeta: 20, // 光照垂直角
            shadow: false,
            postEffect: false, // 后处理(泛光/环境光遮蔽)
            bloom: false,
        },
        style: {
            width: 700,
            height: 560,
        },
    },
    {
        component: 'Globe',
        label: '3D地球',
        icon: 'shangwutubiao-',
        propValue: {
            autoRotate: true, // 自动自转
            autoRotateSpeed: 5, // 自转速度
            distance: 200, // 初始视角距离
            minDistance: 100,
            maxDistance: 350,
            shading: 'lambert', // 着色方式 lambert / realistic / color / none
            palette: 'tech', // 贴图风格 tech 扁平 / satellite 写实(写实海洋)
            textureUrl: '', // 自定义贴图地址,填了就优先用,不再绘制
            environment: '#000011', // 环境色
            mainLight: 2.5, // 主光强度
            ambientLight: 1.2, // 环境光强度
            roughness: 0.4, // 粗糙度(仅写实着色有效)
            metalness: 0.6, // 金属度(仅写实着色有效)
            showGraticule: false, // 是否显示经纬网
            oceanColor: '#0a2a4a', // 海洋颜色
            landColor: '#1a6a9a', // 陆地颜色
            borderColor: 'rgba(255,255,255,0.45)', // 海岸线颜色
            borderWidth: 1, // 海岸线粗细(贴图像素,1 约等于看不见,8 约等于屏幕上 1px)
            gridStep: 0, // 经纬网间隔,0 表示不画
            gridColor: 'rgba(255,255,255,0.12)',
            // ---- 3D 柱(每个点一根柱子,value 即高度) ----
            showBars: false,
            bars: [], // [{ name, lng, lat, value }]
            barColor: '#5acc8a',
            barOpacity: 0.85,
            barSize: 0.7,
            barMinHeight: 0.2,
            barLabelShow: true, // 柱顶显示名字
            barLabelSize: 9,
            barLabelColor: '#fff',
            showCountryLabels: false, // 地表显示国家名
            countryLabels: [], // [{ name, lng, lat }]
            countryLabelSize: 12,
            countryLabelColor: '#fff',
        },
        style: {
            width: 400,
            height: 400,
        },
    },
    {
        component: 'WorldBar3D',
        label: '3D世界柱图',
        icon: 'shangwutubiao-',
        propValue: {
            // ---- 写实海洋底色 ----
            oceanColor: '#071d33', // 地图板下面的海面
            bgFrom: '#0d4a7a', // 容器径向渐变中心
            bgTo: '#02101d', // 容器径向渐变边缘
            // ---- 地图 ----
            regionHeight: 1.6, // 每个国家挤出的高度
            boxWidth: 140, // 地图板块水平宽度,避免画扁
            boxDepth: 100, // Z 轴厚度,决定柱高换算比例
            landColor: '#3f6b4a', // 陆地面颜色
            borderColor: 'rgba(180, 226, 255, 0.35)',
            borderWidth: 0.4,
            opacity: 1,
            emphasisColor: '#ddb84c', // 悬停高亮
            // ---- 视角 ----
            distance: 110,
            alpha: 38,
            beta: 0,
            autoRotate: false,
            autoRotateSpeed: 4,
            minDistance: 100, // 视角缩放下限
            maxDistance: 140, // 视角缩放上限
            panSensitivity: 0, // 禁用平移,防止地图被拖出屏幕
            // ---- 光照 ----
            shading: 'lambert', // lambert 柔和 / realistic 写实
            roughness: 0.7,
            metalness: 0.1,
            mainLight: 1.35,
            ambientLight: 0.55,
            lightAlpha: 30,
            lightBeta: 20,
            shadow: false,
            postEffect: false,
            bloom: false,
            // ---- 柱子 ----
            showBars: true,
            bars: [
                { name: '大众', lng: 10, lat: 51, value: 18.4 },
                { name: '丰田', lng: 138, lat: 36, value: 15.7 },
                { name: '比亚迪', lng: 104, lat: 35, value: 26 },
                { name: '特斯拉', lng: -100, lat: 40, value: 12.5 },
                { name: '现代', lng: 128, lat: 37, value: 8.6 },
            ], // [{ name, lng, lat, value }]
            barSize: 1.5,
            barMinHeight: 1.2,
            barHeightScale: 4, // 柱高整体倍数,数据不变时用它调视觉比例
            barColor: '#5fd6a4', // 关闭分档时用它
            barOpacity: 0.9,
            barLabelShow: true,
            barLabelSize: 11,
            barLabelColor: '#ffffff',
            useVisualMap: true, // 按销量分档上色
            visualMax: 30, // 分档色带的最大值
            visualText: ['品牌销量', '低 → 高'],
            presetStyle: 'ocean',
        },
        style: {
            width: 900,
            height: 620,
        },
    },
]

// 编辑器左侧组件列表 - 品质
const list_yujing = [

    {
        component: 'CommercialStraightRate',
        label: '商品化直行率',
        // elementicon: 'el-icon-s-cooperation',
        style: {
            width: 450,
            height: 300,
            borderRadius: '',
        },
    },
]
for (let i = 0, len = eCharts.length; i < len; i++) {
    const item = eCharts[i]
    item.style = { ...commonStyle, ...item.style }
    eCharts[i] = { ...commonAttr, ...item }
}
for (let i = 0, len = list_yujing.length; i < len; i++) {
    const item = list_yujing[i]
    item.style = { ...commonStyle, ...item.style }
    list_yujing[i] = { ...commonAttr, ...item }
}
export default { eCharts, list_yujing }
