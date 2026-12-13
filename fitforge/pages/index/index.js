const { cloud } = require('../../utils/cloud')
const { store, ownerName } = require('../../utils/store')

Page({
    data: {
        authState: 'checking',
        greeting: '',
        profile: null,
        bmi: null,
        latestPlan: null,
        latestPlanOverview: '',
        todayCheckins: 0,
    },

    async onShow() {
        this.setData({ authState: 'checking' })
        const resolved = await getApp().ensureSession()
        if (resolved && resolved.error) {
            getApp().resetSession()
            this.setData({ authState: 'signed-out' })
            return
        }
        const session = resolved && resolved.data
        if (!session) {
            getApp().resetSession()
            this.setData({ authState: 'signed-out' })
            return
        }
        getApp().globalData.user = session.user
        this.setData({ authState: 'signed-in' })
        this.setGreeting(session.user)
        await this.loadData()
    },

    setGreeting(user) {
        const hour = new Date().getHours()
        const part = hour < 11 ? '早上' : hour < 18 ? '下午' : '晚上'
        const name = user && user.name ? user.name : '训练者'
        this.setData({ greeting: part + '好，' + name + '。今天也是变强的一天。' })
    },

    async loadData() {
        const pRes = await store.getProfile()
        const profile = pRes.data || null
        let bmi = null
        if (profile && profile.height && profile.weight) {
            const h = Number(profile.height) / 100
            bmi = Math.round((Number(profile.weight) / (h * h)) * 10) / 10
        }
        this.setData({ profile, bmi })

        const planRes = await store.listPlans(1)
        const latestPlan = planRes.data && planRes.data[0] ? planRes.data[0] : null
        let overview = ''
        if (latestPlan && latestPlan.content) {
            try {
                const c = typeof latestPlan.content === 'string' ? JSON.parse(latestPlan.content) : latestPlan.content
                overview = c.overview || ''
            } catch (e) { overview = '' }
        }
        this.setData({ latestPlan, latestPlanOverview: overview })

        const session = (await getApp().ensureSession()).data
        const checkins = await store.listMyCheckins(50, session && session.user ? session.user.id : null)
        const today = new Date().toISOString().slice(0, 10)
        const count = (checkins.data || []).filter((c) => c.checkin_date === today).length
        this.setData({ todayCheckins: count })
    },

    onSignedIn() {
        getApp().resetSession()
        this.onShow()
    },

    async doCheckin() {
        if (!this.data.latestPlan) return
        const session = (await getApp().ensureSession()).data
        const res = await store.createCheckin({
            owner_name: ownerName(session),
            plan_id: this.data.latestPlan.id,
            content: '完成今日训练',
        })
        if (res.error) {
            wx.showToast({ title: '打卡失败：' + (res.error.message || '请重试'), icon: 'none' })
            return
        }
        wx.showToast({ title: '打卡成功，继续加油', icon: 'success' })
        this.setData({ todayCheckins: this.data.todayCheckins + 1 })
    },

    goEditProfile() { wx.navigateTo({ url: '/pages/profile-edit/profile-edit' }) },
    goPlanGenerate() { wx.navigateTo({ url: '/pages/plan-generate/plan-generate' }) },
    goPlanDetail() {
        wx.navigateTo({ url: '/pages/plan-detail/plan-detail?id=' + this.data.latestPlan.id })
    },
    goPlans() { wx.navigateTo({ url: '/pages/plan-detail/plan-detail?list=1' }) },
    goAnalysis() { wx.navigateTo({ url: '/pages/analysis/analysis' }) },
    goCommunity() { wx.switchTab({ url: '/pages/community/community' }) },
    goExercises() { wx.switchTab({ url: '/pages/exercises/exercises' }) },
    goMessages() { wx.navigateTo({ url: '/pages/messages/messages' }) },
})
