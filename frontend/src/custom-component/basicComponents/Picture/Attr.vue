<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <el-form>
            <el-form-item label="图片">
                <el-upload
                    action=""
                    :auto-upload="false"
                    :show-file-list="false"
                    accept="image/*"
                    :on-change="handleChange"
                >
                    <el-button size="mini" icon="el-icon-upload2">导入图片</el-button>
                </el-upload>
                <el-button size="mini" class="reset-btn" @click="resetImage">恢复默认</el-button>
            </el-form-item>
            <el-form-item label="适应方式">
                <el-select v-model="fitType" size="mini" style="width: 100%">
                    <el-option label="拉伸填满(默认)" value="fill"></el-option>
                    <el-option label="等比缩放并留白" value="contain"></el-option>
                    <el-option label="等比缩放并裁剪" value="cover"></el-option>
                </el-select>
            </el-form-item>
            <el-form-item label="镜像翻转">
                <div style="clear: both;">
                    <el-checkbox v-model="curComponent.propValue.flip.horizontal" label="horizontal">水平翻转</el-checkbox>
                    <el-checkbox v-model="curComponent.propValue.flip.vertical" label="vertical">垂直翻转</el-checkbox>
                </div>
            </el-form-item>
            <!-- 圆角不在这里重复给输入框:CommonAttr 已经有一个「边框半径」,
                 它写的也是 element.style.borderRadius,两个入口会打架 -->
        </el-form>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr.vue'
import toast from '@/utils/toast'

// 与 Toolbar.vue 的「插入图片」保持一致,存 base64 而不是 blob:
// localStorage 只有 canvasData 一个键,存 blob url 刷新后失效
const DEFAULT_URL = require('@/assets/title.jpg')

export default {
    name: 'PictureAttr',
    components: { CommonAttr },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
        fitType: {
            get() {
                return (this.curComponent.propValue && this.curComponent.propValue.fit) || 'fill'
            },
            set(val) {
                this.$set(this.curComponent.propValue, 'fit', val)
            },
        },
    },
    methods: {
        handleChange(file) {
            const raw = file.raw
            if (!raw) {
                return
            }
            if (!raw.type || !raw.type.includes('image')) {
                toast('只能导入图片')
                return
            }
            // base64 会整体进 localStorage,超过 2MB 时大概率写不进去,提前拦住
            if (raw.size > 2 * 1024 * 1024) {
                toast('图片超过 2MB,请压缩后再导入')
                return
            }

            const reader = new FileReader()
            reader.onload = (res) => {
                this.curComponent.propValue.url = res.target.result
                // 按原图比例调整组件尺寸,否则拉伸后图片会变形
                const img = new Image()
                img.onload = () => {
                    const maxW = 800
                    const maxH = 600
                    const scale = Math.min(maxW / img.width, maxH / img.height, 1)
                    this.$store.commit('setShapeStyle', {
                        width: Math.round(img.width * scale),
                        height: Math.round(img.height * scale),
                    })
                }
                img.src = res.target.result
            }
            reader.readAsDataURL(raw)
        },

        resetImage() {
            this.curComponent.propValue.url = DEFAULT_URL
        },
    },
}
</script>

<style lang="scss" scoped>
.reset-btn {
    margin-left: 8px;
}
</style>