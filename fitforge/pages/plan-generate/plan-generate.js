const { cloud } = require('../../utils/cloud')
const { store, ownerName } = require('../../utils/store')
const { generatePlan } = require('../../utils/ai')

Page({
    data: {
        profile: null,
        generating: false,
        result: null,
        savedId: null,
    },

    async onShow() {
        const res = await getApp().ensureSession()
        if (!res || !res.data) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            setTimeout(() => wx.navigateBack(), 500)
            return
        }
        const p = await store.getProfile()
        this.setData({ profile: p.data })
    },

    async generate() {
        if (!this.data.profile) {
            wx.showToast({ title: '请先建立训练档案', icon: 'none' })
            return
        }
        this.setData({ generating: true, result: null, savedId: null })
        wx.showLoading({ title: 'AI 制定计划中' })
        try {
            // 取最近一次体态分析结论作为参考
            const analyses = await store.listAnalyses(1)
            let analysis = null
            if (analyses.data && analyses.data[0] && analyses.data[0].result) {
                try { analysis = JSON.parse(analyses.data[0].result) } catch (e) { analysis = null }
            }
            const result = await generatePlan(this.data.profile, analysis)
            const session = (await getApp().ensureSession()).data
            const saved = await store.createPlan({
                title: result.title,
                goal: result.goal || this.data.profile.goal,
                weeks: result.weeks,
                days_per_week: result.days_per_week,
                content: JSON.stringify(result),
                owner_name: ownerName(session),
            })
            wx.hideLoading()
            this.setData({ generating: false })
            if (saved.error || !saved.data || !saved.data[0]) {
                wx.showToast({ title: '生成成功但保存失败', icon: 'none' })
                this.setData({ result })
                return
            }
            this.setData({ result, savedId: saved.data[0].id })
            wx.showToast({ title: '计划已生成', icon: 'success' })
        } catch (e) {
            wx.hideLoading()
            this.setData({ generating: false })
            wx.showToast({ title: e.message || '生成失败，请重试', icon: 'none' })
        }
    },

    goDetail() {
        if (this.data.savedId) {
            wx.navigateTo({ url: '/pages/plan-detail/plan-detail?id=' + this.data.savedId })
        }
    },
    goEdit() { wx.navigateTo({ url: '/pages/profile-edit/profile-edit' }) },
})
