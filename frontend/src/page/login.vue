<template>
    <div class="login_page">
        <transition name="form-fade" mode="in-out">
            <section class="form_contianer">
                <div class="titleArea rflex">
                    <img class="logo" :src="logo" alt="admin" />
                    <span class="title"><i>Data-Viz</i></span>
                </div>
                <el-form
                    ref="loginForm"
                    :model="loginForm"
                    :rules="rules"
                    class="loginForm"
                >
                    <el-form-item prop="us" class="login-item">
                        <span class="loginTips"><icon-svg icon-class="iconuser" /></span>
                        <el-input
                            v-model="loginForm.us"
                            class="area"
                            type="text"
                            placeholder="用户名或邮箱"
                            @keyup.enter.native="submitForm('loginForm')"
                        />
                    </el-form-item>
                    <el-form-item prop="ps" class="login-item">
                        <span class="loginTips"><icon-svg icon-class="iconLock" /></span>
                        <el-input
                            v-model="loginForm.ps"
                            class="area"
                            type="password"
                            placeholder="密码"
                            @keyup.enter.native="submitForm('loginForm')"
                        />
                    </el-form-item>
                    <el-form-item>
                        <div>
                            <el-button
                                type="primary"
                                class="submit_btn"
                                @click="submitForm('loginForm')"
                            >
                                登录
                            </el-button>
                        </div>
                    </el-form-item>
                    <!-- 注册入口已移除:自用管理后台不开放自助注册,要加账号走「用户管理 → 新增用户」 -->
                    <!-- <div class="tiparea">
            <p class="wxtip">温馨提示：</p>
            <p class="tip">
              用户名为：admin/editor<span>(可用于切换权限)</span>
            </p>
            <p class="tip">密码为：123456</p>
          </div> -->
                </el-form>
            </section>
        </transition>
    </div>
</template>

<script>
import logoImg from '@/assets/img/logo.png'
import { login } from '@/api/user'

export default {
    data() {
        return {
            logo: logoImg,
            loginForm: {
                us: '',
                ps: '',
            },
            rules: {
                us: [
                    { required: true, message: '请输入用户名或邮箱', trigger: 'blur' },
                    {
                        min: 2,
                        max: 64,
                        message: '长度在 2 到 64 个字符',
                        trigger: 'blur',
                    },
                    // 后端的账号是 admin / zhangsan 这种用户名,而原来只放行邮箱格式,
                    // 用后端里真实存在的账号登录时会被这条校验挡住,根本发不出请求。
                    // 这里放宽成「用户名或邮箱」都接受。
                    {
                        pattern: /^[\w-]{2,64}$|^\w+([-+.]\w+)*@\w+([-.]\w+)*\.\w+([-.]\w+)*$/,
                        message: '请输入正确的用户名或邮箱',
                    },
                ],
                ps: [{ required: true, message: '请输入密码', trigger: 'blur' }],
            },
        }
    },
    mounted() {},
    methods: {
        showMessage(type, message) {
            this.$message({
                type,
                message,
            })
        },
        // 自用版:没有 type 参数了 —— 原来靠 type=='login' 区分登录/注册,
        // 而输入框的 @keyup.enter 调的是 submitForm('loginForm'),type 是 undefined,
        // 一按回车就走注册分支。注册入口拿掉后这个分支不存在了,顺手修掉。
        submitForm(loginForm) {
            this.$refs[loginForm].validate((valid) => {
                if (valid) {
                    const userinfo = this.loginForm
                    login(userinfo).then((res) => {
                        // res = { code, msg, data:{ userName, name }, token, userName, ... }
                        const userName = (res.data && res.data.userName) || res.userName || userinfo.us
                        this.$store.dispatch('SetLoginInfo', { token: res.token, userName })
                        this.$router.push({ path: '/' })
                        this.$store.dispatch('initLeftMenu') // 设置左边菜单始终为展开状态
                    })
                }
            })
        },
    },
}
</script>

<style lang="scss" scoped>
.login_page {
  position: absolute;
  width: 100%;
  height: 100%;
  background: url(../assets/img/bg9.jpg) no-repeat center center;
  background-size: 100% 100%;
}
.form_contianer {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: #fff;
  width: 370px;
  border-radius: 5px;
  padding: 25px;
  text-align: center;
  .titleArea {
    justify-content: center;
    align-items: center;

    // 去掉模板残留的 uppercase,否则 Data-Viz 会显示成 DATA-VIZ(中文本来不受影响)
    font-size: 22px;
    width: 100%;
    padding-bottom: 20px;
    .logo {
      width: 40px;
      margin-right: 10px;
    }
    .title {
      i {
        color: #ff6c60;
      }
    }
  }

  .loginForm {
    .submit_btn {
      width: 100%;
      padding: 13px 0;
      font-size: 16px;
    }
    .loginTips {
      position: absolute;
      left: 10px;
      z-index: 20;
      // color: #FF7C1A;
      font-size: 18px;
      top: 50%;
      transform: translateY(-50%);
    }
    .getCode {
      position: absolute;
      right: 0px;
      font-size: 12px;
      z-index: 20;
      // color: #FF7C1A;
      top: 50%;
      transform: translateY(-50%);
    }
  }
}

.manage_tip {
  margin-bottom: 20px;
  .title {
    font-family: cursive;
    font-weight: bold;
    font-size: 26px;
    color: #fff;
  }
  .logo {
    width: 60px;
    height: 60px;
  }
}

.tiparea {
  text-align: left;
  font-size: 12px;
  color: #4cbb15;
  padding: 10px 0;
  .tip {
    margin-left: 54px;
  }
}

.form-fade-enter-active,
.form-fade-leave-active {
  transition: all 1s;
}
.form-fade-enter,
.form-fade-leave-active {
  transform: translate3d(0, -50px, 0);
  opacity: 0;
}
.loginForm {
  .el-button--primary {
    background-color: #1e0ff0;
    border: 1px solid #1e1aff;
  }
}
.sanFangArea {
  border-top: 1px solid #dcdfe6;
  padding: 10px 0;
  display: none;
  .title {
    font-size: 14px;
    color: #8b9196;
    margin-bottom: 10px;
  }
  ul {
    li {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      .svg-icon {
        font-size: 24px;
      }
    }
  }
}
</style>
