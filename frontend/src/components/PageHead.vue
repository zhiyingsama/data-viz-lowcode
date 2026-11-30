<template>
    <header class="page-head">
        <div class="ph-text">
            <p v-if="eyebrow" class="ph-eyebrow">{{ eyebrow }}</p>
            <h1 class="ph-title">{{ title }}</h1>
            <p v-if="desc || $slots.desc" class="ph-desc">
                <slot name="desc">{{ desc }}</slot>
            </p>
        </div>
        <div v-if="$slots.default" class="ph-ops">
            <slot />
        </div>
    </header>
</template>

<script>
/**
 * 后台页面统一标题块。
 * 结构照参考稿：上面一行小字（日期/分组），中间大标题，下面一句说明，右侧放操作。
 */
export default {
    name: 'PageHead',
    props: {
        title: {
            type: String,
            required: true,
        },
        desc: {
            type: String,
            default: '',
        },
        eyebrow: {
            type: String,
            default: '',
        },
    },
}
</script>

<style lang="scss" scoped>
.page-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 18px;
}

.ph-eyebrow {
    margin-bottom: 6px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .14em;
    color: var(--dv-muted);
    text-transform: uppercase;
}

.ph-title {
    font-size: 22px;
    font-weight: 700;
    letter-spacing: .01em;
    color: var(--dv-ink);
    line-height: 1.3;
}

.ph-desc {
    margin-top: 6px;
    font-size: 13px;
    color: var(--dv-muted);

    b {
        color: var(--dv-ink-2);
        font-weight: 600;
    }
}

.ph-ops {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}
</style>
