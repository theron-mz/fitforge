const { cloud } = require('./utils/cloud')

App({
    globalData: {
        appName: '铁馆 FITFORGE',
        user: null,
        profile: null,
    },

    // 会话缓存：登录或退出后必须 reset，避免拿到过期 session
    ensureSession() {
        if (!this.sessionPromise) {
            this.sessionPromise = cloud.auth.getSession()
        }
        return this.sessionPromise
    },
    resetSession() {
        this.sessionPromise = null
    },
})
