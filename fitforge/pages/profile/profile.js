const { cloud } = require('../../utils/cloud')
const { store } = require('../../utils/store')

Page({
    data: {
        authState: 'checking',
        userName: '',
        userChar: '铁',
        userId: '',
        statProfile: 0,
        statPlans: 0,
        statAnalyses: 0,
        statCheckins: 0,
    },

    async onShow() {
        const res = await getApp().ensureSession()
        if (!res || res.error || !res.data) {
            getApp().resetSession()
            this.setData({ authState: 'signed-out' })
            return
        }
        const user = res.data.user || {}
        const id = user.id || user.email || ''
        const name = user.name || (user.email ? user.email.split('@')[0] : '训练者')
        this.setData({
            authState: 'signed-in',
            userName: name,
            userChar: String(name).charAt(0),
            userId: String(id).slice(0, 6).toUpperCase(),
        })
        await this.loadStats()
    },

    async loadStats() {
        const session = (await getApp().ensureSession()).data
        const uid = session && session.user ? session.user.id : null
        const [p, pl, a, c] = await Promise.all([
            store.getProfile(), store.listPlans(50), store.listAnalyses(50), store.listMyCheckins(100, uid),
        ])
        this.setData({
            statProfile: p.data ? 1 : 0,
            statPlans: (pl.data || []).length,
            statAnalyses: (a.data || []).length,
            statCheckins: (c.data || []).length,
        })
    },

    onSignedIn() {
        getApp().resetSession()
        this.onShow()
    },

    async doLogout() {
        const res = await wx.showModal({ title: '退出登录', content: '确认退出当前账号？', confirmColor: '#D6FF3F' })
        if (!res.confirm) return
        await cloud.auth.signOut()
        getApp().resetSession()
        this.setData({ authState: 'signed-out' })
        wx.showToast({ title: '已退出', icon: 'none' })
    },

    goEditProfile() { wx.navigateTo({ url: '/pages/profile-edit/profile-edit' }) },
    goAnalysis() { wx.navigateTo({ url: '/pages/analysis/analysis' }) },
    goPlanGenerate() { wx.navigateTo({ url: '/pages/plan-generate/plan-generate' }) },
    goPlans() { wx.navigateTo({ url: '/pages/plan-detail/plan-detail?list=1' }) },
    goMessages() { wx.navigateTo({ url: '/pages/messages/messages' }) },
})
