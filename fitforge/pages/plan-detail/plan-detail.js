const { store, ownerName } = require('../../utils/store')

Page({
    data: {
        mode: 'detail',
        plan: null,
        plans: [],
        loading: true,
    },

    async onLoad(options) {
        this.setData({ mode: options.list === '1' ? 'list' : 'detail' })
        await getApp().ensureSession()
    },

    async onShow() {
        if (this.data.mode === 'list') await this.loadList()
        else await this.loadDetail()
    },

    async loadList() {
        const res = await store.listPlans(50)
        const plans = (res.data || []).map((p) => Object.assign({}, p, {
            timeText: p.created_at ? new Date(p.created_at).toLocaleDateString() : '',
        }))
        this.setData({ plans })
    },

    async loadDetail() {
        this.setData({ loading: true })
        const id = this.options.id
        if (!id) {
            this.setData({ plan: null, loading: false })
            return
        }
        const res = await store.getPlan(id)
        let plan = res.data
        if (plan && plan.content) {
            try {
                const c = typeof plan.content === 'string' ? JSON.parse(plan.content) : plan.content
                plan = Object.assign({}, plan, c)
            } catch (e) { /* 保留原样 */ }
        }
        this.setData({ plan: plan || null, loading: false })
    },

    openPlan(e) { wx.navigateTo({ url: '/pages/plan-detail/plan-detail?id=' + e.currentTarget.dataset.id }) },

    async delPlan(e) {
        const id = e.currentTarget.dataset.id
        const r = await wx.showModal({ title: '删除计划', content: '确认删除这份计划？', confirmColor: '#D6FF3F' })
        if (!r.confirm) return
        const res = await store.deletePlan(id)
        if (res.error) {
            wx.showToast({ title: '删除失败', icon: 'none' })
            return
        }
        wx.showToast({ title: '已删除', icon: 'success' })
        this.loadList()
    },

    async checkin() {
        const session = (await getApp().ensureSession()).data
        if (!session) return
        const planId = this.options.id ? Number(this.options.id) : null
        const res = await store.createCheckin({
            owner_name: ownerName(session),
            plan_id: planId,
            content: '完成 ' + (this.data.plan ? this.data.plan.title : '今日') + ' 训练',
        })
        if (res.error) {
            wx.showToast({ title: '打卡失败', icon: 'none' })
            return
        }
        wx.showToast({ title: '打卡成功', icon: 'success' })
    },

    goGenerate() { wx.navigateTo({ url: '/pages/plan-generate/plan-generate' }) },
})
