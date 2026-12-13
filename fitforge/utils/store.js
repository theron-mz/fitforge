// 数据访问层：封装 7 张表的增删改查，所有方法返回 { data, error }，不 throw
const { cloud } = require('./cloud')

function unwrap(res) {
    if (res && res.error) return { data: null, error: res.error }
    return { data: res && res.data, error: null }
}

async function safe(promise) {
    try {
        const res = await promise
        return unwrap(res)
    } catch (e) {
        return { data: null, error: { message: e && e.message ? e.message : '请求失败' } }
    }
}

// 当前登录用户昵称快照
function ownerName(session) {
    return session && session.user ? (session.user.name || null) : null
}

const store = {
    // ---------- 用户档案 profiles ----------
    async getProfile() {
        const res = await safe(
            cloud.database.from('profiles').select('*').order('created_at', { ascending: false }).limit(1)
        )
        if (res.error) return res
        return { data: (res.data && res.data[0]) || null, error: null }
    },
    async saveProfile(values) {
        const existing = await this.getProfile()
        const payload = {
            gender: values.gender || null,
            age: values.age != null ? Number(values.age) : null,
            height: values.height != null ? Number(values.height) : null,
            weight: values.weight != null ? Number(values.weight) : null,
            body_fat: values.body_fat != null ? Number(values.body_fat) : null,
            goal: values.goal || null,
            experience: values.experience || null,
            weekly_days: values.weekly_days != null ? Number(values.weekly_days) : null,
            session_minutes: values.session_minutes != null ? Number(values.session_minutes) : null,
            intensity: values.intensity || null,
            injury: values.injury || null,
            injury_detail: values.injury_detail || null,
            updated_at: new Date().toISOString(),
        }
        if (existing.data && existing.data.id) {
            return safe(
                cloud.database.from('profiles').update(payload).eq('id', existing.data.id).select()
            )
        }
        return safe(cloud.database.from('profiles').insert(payload).select())
    },

    // ---------- 体态/照片分析 analyses ----------
    async listAnalyses(limit) {
        return safe(
            cloud.database.from('analyses').select('*').order('created_at', { ascending: false }).limit(limit || 20)
        )
    },
    async createAnalysis(values) {
        return safe(cloud.database.from('analyses').insert({
            photo_type: values.photo_type || null,
            photo_url: values.photo_url || null,
            height: values.height != null ? Number(values.height) : null,
            weight: values.weight != null ? Number(values.weight) : null,
            body_fat: values.body_fat != null ? Number(values.body_fat) : null,
            score: values.score != null ? Number(values.score) : null,
            result: values.result || null,
            owner_name: values.owner_name || null,
        }).select())
    },
    async deleteAnalysis(id) {
        return safe(cloud.database.from('analyses').delete().eq('id', id).select())
    },

    // ---------- 训练计划 plans ----------
    async listPlans(limit) {
        return safe(
            cloud.database.from('plans').select('*').order('created_at', { ascending: false }).limit(limit || 20)
        )
    },
    async getPlan(id) {
        const res = await safe(cloud.database.from('plans').select('*').eq('id', id).maybeSingle())
        return res
    },
    async createPlan(values) {
        return safe(cloud.database.from('plans').insert({
            title: values.title || '我的训练计划',
            goal: values.goal || null,
            weeks: values.weeks != null ? Number(values.weeks) : null,
            days_per_week: values.days_per_week != null ? Number(values.days_per_week) : null,
            content: values.content || null,
            owner_name: values.owner_name || null,
        }).select())
    },
    async deletePlan(id) {
        return safe(cloud.database.from('plans').delete().eq('id', id).select())
    },

    // ---------- 打卡 checkins ----------
    async listCheckins(limit) {
        return safe(
            cloud.database.from('checkins').select('*').order('created_at', { ascending: false }).limit(limit || 30)
        )
    },
    async listMyCheckins(limit, uid) {
        let q = cloud.database.from('checkins').select('*')
        if (uid) q = q.eq('owner_id', uid)
        return safe(q.order('checkin_date', { ascending: false }).limit(limit || 30))
    },
    async createCheckin(values) {
        return safe(cloud.database.from('checkins').insert({
            owner_name: values.owner_name || null,
            avatar_url: values.avatar_url || null,
            checkin_date: values.checkin_date || new Date().toISOString().slice(0, 10),
            plan_id: values.plan_id != null ? Number(values.plan_id) : null,
            duration: values.duration != null ? Number(values.duration) : null,
            content: values.content || null,
            image_url: values.image_url || null,
        }).select())
    },
    async deleteCheckin(id) {
        return safe(cloud.database.from('checkins').delete().eq('id', id).select())
    },

    // ---------- 社区动态 posts ----------
    async listPosts(limit) {
        return safe(
            cloud.database.from('posts').select('*').order('created_at', { ascending: false }).limit(limit || 30)
        )
    },
    async createPost(values) {
        return safe(cloud.database.from('posts').insert({
            owner_name: values.owner_name || null,
            avatar_url: values.avatar_url || null,
            post_type: values.post_type || '分享',
            content: values.content || null,
            image_url: values.image_url || null,
            tags: values.tags || null,
        }).select())
    },
    async deletePost(id) {
        return safe(cloud.database.from('posts').delete().eq('id', id).select())
    },
    async bumpLike(table, id) {
        const res = await safe(cloud.database.from(table).select('like_count').eq('id', id).maybeSingle())
        if (res.error || !res.data) return res
        const next = (res.data.like_count || 0) + 1
        return safe(cloud.database.from(table).update({ like_count: next }).eq('id', id).select())
    },

    // ---------- 点赞记录 likes ----------
    async hasLiked(targetType, targetId) {
        const res = await safe(
            cloud.database.from('likes').select('id').eq('target_type', targetType).eq('target_id', targetId).limit(1)
        )
        if (res.error) return { data: false, error: res.error }
        return { data: !!(res.data && res.data.length), error: null }
    },
    async addLike(targetType, targetId) {
        return safe(cloud.database.from('likes').insert({ target_type: targetType, target_id: Number(targetId) }).select())
    },
    async removeLike(targetType, targetId) {
        return safe(cloud.database.from('likes').delete().eq('target_type', targetType).eq('target_id', Number(targetId)).select())
    },

    // ---------- 动作库 exercises ----------
    async listExercises(category) {
        let q = cloud.database.from('exercises').select('*')
        if (category && category !== '全部') q = q.eq('category', category)
        return safe(q.order('id', { ascending: true }).limit(100))
    },
    async getExercise(id) {
        return safe(cloud.database.from('exercises').select('*').eq('id', id).maybeSingle())
    },
    async createExercise(values) {
        return safe(cloud.database.from('exercises').insert({
            owner_name: values.owner_name || null,
            name: values.name,
            category: values.category,
            equipment: values.equipment || null,
            difficulty: values.difficulty || null,
            description: values.description || null,
            tips: values.tips || null,
            image_url: values.image_url || null,
        }).select())
    },
}

module.exports = { store, ownerName }
