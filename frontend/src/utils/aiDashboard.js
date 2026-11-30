/**
 * 把一次 AI 分析的图表落成一块大屏。
 *
 * 复用左侧组件库里的两个条目：
 *   - EChartsCode：它的 propValue.code 就是一段 ECharts option 的 JSON 文本，
 *     AI 生成的 option 直接塞进去即可，不需要为每种图再写一个组件。
 *   - VText：标题和结论，propValue 是 v-html 字符串，换行用 <br>。
 *
 * 注意注册表是**模块级单例**，合并 commonAttr 时是就地改数组里的对象，
 * 所以这里必须先 deepCopy 再改，否则会把左侧组件列表里的模板一起改掉。
 */

import business from '@/custom-component/busunessConponents/index.js'
import basics from '@/custom-component/basicComponents/index.js'
import { deepCopy } from '@/utils/utils'
import generateID from '@/utils/generateID'
import { createDashboard } from '@/utils/dashboardStore'

function findEntry(list, component) {
    const found = (list || []).find(item => item.component === component)
    return found ? deepCopy(found) : null
}

function textComponent(content, style) {
    const base = findEntry(basics, 'VText')
    if (!base) return null
    base.id = generateID()
    base.propValue = content
    base.style = { ...base.style, ...style }
    return base
}

function chartComponent(option, style) {
    const base = findEntry(business.eCharts, 'EChartsCode')
    if (!base) return null
    base.id = generateID()
    base.propValue = {
        ...base.propValue,
        code: JSON.stringify(option, null, 2),
    }
    base.style = { ...base.style, ...style }
    return base
}

/** 结论太长会把标题区挤爆，这里按字数截断 */
function clip(text, max) {
    const str = String(text || '').replace(/\s+/g, ' ').trim()
    return str.length > max ? `${str.slice(0, max)}…` : str
}

/**
 * @param {{datasetLabel:string, question:string, text:string, chart:{option:Object}}} params
 * @returns 新大屏的元信息（含 id），失败返回 null
 */
export function createDashboardFromAnalysis({ datasetLabel, question, text, chart }) {
    if (!chart || !chart.option) return null

    const title = textComponent(
        `${datasetLabel} · ${clip(question, 24)}`,
        {
            left: 80,
            top: 48,
            width: 1760,
            height: 52,
            fontSize: '30',
            fontWeight: 700,
            color: '#e8efe9',
        },
    )

    const summary = textComponent(clip(text, 90), {
        left: 80,
        top: 112,
        width: 1760,
        height: 36,
        fontSize: '16',
        fontWeight: 400,
        color: '#9fb3a8',
    })

    const graphic = chartComponent(chart.option, {
        left: 80,
        top: 176,
        width: 1760,
        height: 800,
    })

    const componentData = [title, summary, graphic].filter(Boolean)

    return createDashboard({
        name: `${datasetLabel}分析 · ${clip(question, 16)}`,
        componentData,
        canvasStyleData: {
            width: 1920,
            height: 1080,
            backgroundColor: '#0b1a13',
            color: '#e8efe9',
        },
    })
}
