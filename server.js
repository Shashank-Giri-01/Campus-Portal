const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = 'somaiya_secure_master_core_vault_2026';

// PostgreSQL Dynamic Connection Pool
const dbPool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'somaiya_portal',
    password: 'password@321', 
    port: 5432,
});

const otpCache = new Map();

// ==========================================
// 🛡️ SECURITY MIDDLEWARE: JWT TOKEN VERIFIER
// ==========================================
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ status: 'UNAUTHORIZED', message: 'Access token signature missing.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ status: 'FORBIDDEN', message: 'Session expired or compromised.' });
        req.user = user;
        next();
    });
}

// ==========================================
// 1. AUTH: REQUEST OTP (Feature 1 & 2)
// ==========================================
app.post('/api/auth/request-otp', (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ status: 'ERROR', message: 'Email identifier required.' });

    // Strict Domain Regex Check
    if (!/^[a-zA-Z0-9._%+-]+@somaiya\.edu$/.test(email.trim().toLowerCase())) {
        return res.status(403).json({ status: 'DENIED', message: 'Strict Protection Shield: Only official @somaiya.edu email profiles are permitted.' });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    otpCache.set(email.toLowerCase(), { otp, expiresAt: Date.now() + 5 * 60 * 1000 });

    // Mobile/WhatsApp Network Simulation logs
    console.log(`\n================== 📱 WHATSAPP/SMS GATEWAY EMULATOR ==================`);
    console.log(`✉️ Target Node: ${email}`);
    console.log(`🔑 Secure Handshake Token: ${otp}`);
    console.log(`======================================================================\n`);

    return res.status(200).json({ status: 'SUCCESS', message: 'Verification transaction token pushed to virtual mobile terminal logs.' });
});

// ==========================================
// 2. AUTH: VERIFY OTP & SYNC (Feature 3)
// ==========================================
app.post('/api/auth/verify-otp', async (req, res) => {
    const { email, otp, fullName, phoneNumber, courseDept } = req.body;
    const cached = otpCache.get(email.toLowerCase());

    if (!cached || cached.otp !== otp.trim() || Date.now() > cached.expiresAt) {
        return res.status(401).json({ status: 'INVALID', message: 'Session mismatched or access token expired.' });
    }
    otpCache.delete(email.toLowerCase());

    try {
        let userResult = await dbPool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
        let user = userResult.rows[0];

        if (!user) {
            const insertResult = await dbPool.query(
                'INSERT INTO users (full_name, email, phone_number, course_dept, karma_points) VALUES ($1, $2, $3, $4, 100) RETURNING *',
                [fullName, email.toLowerCase(), phoneNumber, courseDept]
            );
            user = insertResult.rows[0];
            console.log(`✨ Registered detailed database entry for structural node: ${email}`);
        }

        const accessToken = jwt.sign({ userId: user.user_id, email: user.email }, JWT_SECRET, { expiresIn: '24h' });
        return res.status(200).json({ status: 'SUCCESS', token: accessToken, user });
    } catch (err) {
        return res.status(500).json({ status: 'DB_ERROR', error_details: err.message });
    }
});

// ==========================================
// 3. FEATURE: UPDATE WISHLIST NOTIFY ALERTS (Feature 6)
// ==========================================
app.post('/api/users/wishlist', authenticateToken, async (req, res) => {
    const { category } = req.body;
    try {
        await dbPool.query('UPDATE users SET wishlist_category = $1 WHERE user_id = $2', [category || null, req.user.userId]);
        return res.status(200).json({ status: 'SUCCESS', message: 'Wishlist preferences updated.' });
    } catch (err) { return res.status(500).json({ status: 'DB_ERROR', error: err.message }); }
});

// ==========================================
// 4. CORE: BROADCAST SIGNAL (Feature 5 & 9)
// ==========================================
app.post('/api/requests/create', authenticateToken, async (req, res) => {
    const { itemTitle, description, urgency, category, durationDays } = req.body;
    try {
        await dbPool.query(
            'INSERT INTO campus_requests (requester_id, item_title, description, urgency, category, duration_days, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
            [req.user.userId, itemTitle, description, urgency, category || 'General', parseInt(durationDays) || 1, 'OPEN']
        );
        return res.status(200).json({ status: 'SUCCESS', message: 'Signal distributed into broad system grids.' });
    } catch (err) { return res.status(500).json({ status: 'DB_ERROR', error: err.message }); }
});

// ==========================================
// 5. CORE: STREAM FEED WITH SEARCH, RADAR & WISHLIST ALERTS (Feature 4, 5 & 6)
// ==========================================
app.get('/api/requests/active', authenticateToken, async (req, res) => {
    const { search, category, deptFilter } = req.query;
    try {
        // Fetch User's details first to handle alerts and department match
        const profileData = await dbPool.query('SELECT * FROM users WHERE user_id = $1', [req.user.userId]);
        const user = profileData.rows[0];

        let queryStr = `
            SELECT r.*, u.full_name as requester_name, u.course_dept 
            FROM campus_requests r JOIN users u ON r.requester_id = u.user_id 
            WHERE r.status = 'OPEN' AND r.requester_id != $1`;
        let params = [req.user.userId];

        if (category && category !== 'All') {
            queryStr += ` AND r.category = $${params.length + 1}`;
            params.push(category);
        }
        if (search) {
            queryStr += ` AND (r.item_title ILIKE $${params.length + 1} OR r.description ILIKE $${params.length + 1})`;
            params.push(`%${search}%`);
        }
        if (deptFilter === 'true') {
            queryStr += ` AND u.course_dept = $${params.length + 1}`;
            params.push(user.course_dept);
        }
        queryStr += ` ORDER BY r.created_at DESC`;

        const feedRes = await dbPool.query(queryStr, params);
        const leaders = await dbPool.query('SELECT full_name, karma_points FROM users ORDER BY karma_points DESC LIMIT 3');

        // Fetch Detailed Connection Vault History (Lent & Borrowed) (Feature 7 & 8)
        const borrowed = await dbPool.query(`
            SELECT r.*, u.full_name as peer_name, u.phone_number as peer_phone, u.course_dept as peer_dept,
            (r.connected_at + (r.duration_days || ' days')::INTERVAL) as due_date
            FROM campus_requests r JOIN users u ON r.fulfiller_id = u.user_id 
            WHERE r.requester_id = $1 ORDER BY r.created_at DESC`, [req.user.userId]);

        const lent = await dbPool.query(`
            SELECT r.*, u.full_name as peer_name, u.phone_number as peer_phone, u.course_dept as peer_dept,
            (r.connected_at + (r.duration_days || ' days')::INTERVAL) as due_date
            FROM campus_requests r JOIN users u ON r.requester_id = u.user_id 
            WHERE r.fulfiller_id = $1 ORDER BY r.created_at DESC`, [req.user.userId]);

        // Wishlist Notification Trigger: check if any open request matches user's alert tag
        let wishlistAlertTriggered = false;
        if (user.wishlist_category) {
            const matchCount = await dbPool.query("SELECT COUNT(*) FROM campus_requests WHERE status='OPEN' AND category=$1 AND requester_id != $2", [user.wishlist_category, user.user_id]);
            if (parseInt(matchCount.rows[0].count) > 0) wishlistAlertTriggered = true;
        }

        // Live Penalty Calculator Execution Logic (Feature 10)
        // Automatically deduct points if current system time crosses expected return window
        await dbPool.query(`
            UPDATE users SET karma_points = GREATEST(0, karma_points - 10) 
            WHERE user_id IN (
                SELECT requester_id FROM campus_requests 
                WHERE status = 'CONNECTED' AND (connected_at + (duration_days || ' days')::INTERVAL) < NOW()
            )
        `);

        return res.status(200).json({ 
            status: 'SUCCESS', 
            requests: feedRes.rows, 
            leaderboard: leaders.rows, 
            history: { borrowed: borrowed.rows, lent: lent.rows },
            wishlistTrigger: wishlistAlertTriggered
        });
    } catch (err) { return res.status(500).json({ status: 'DB_ERROR', error: err.message }); }
});

// ==========================================
// 6. CORE: P2P CONNECT HANDSHAKE SIGNAL (Feature 8 & 9)
// ==========================================
app.post('/api/requests/accept', authenticateToken, async (req, res) => {
    const { requestId, conditionNote } = req.body;
    try {
        await dbPool.query(
            "UPDATE campus_requests SET status = 'CONNECTED', fulfiller_id = $1, connected_at = NOW(), item_condition_note = $2 WHERE request_id = $3", 
            [req.user.userId, conditionNote || 'Good Condition', requestId]
        );
        return res.status(200).json({ status: 'SUCCESS', message: 'Mutual Handshake established.' });
    } catch (err) { return res.status(500).json({ status: 'DB_ERROR', error: err.message }); }
});

// ==========================================
// 7. NEW: SIGNAL TRANSACTION STEP 3 -> RETURN PENDING (Feature 9)
// ==========================================
app.post('/api/requests/trigger-return', authenticateToken, async (req, res) => {
    const { requestId } = req.body;
    try {
        await dbPool.query("UPDATE campus_requests SET status = 'RETURN_PENDING' WHERE request_id = $1 AND requester_id = $2", [requestId, req.user.userId]);
        return res.status(200).json({ status: 'SUCCESS', message: 'Return pipeline initialized.' });
    } catch (err) { return res.status(500).json({ status: 'DB_ERROR', error: err.message }); }
});

// ==========================================
// 8. NEW: FINAL STAGE SIGNAL CLOSE + RATING LOCK (Feature 10)
// ==========================================
app.post('/api/requests/close-vault', authenticateToken, async (req, res) => {
    const { requestId, ratingStars } = req.body;
    try {
        const reqData = await dbPool.query('SELECT * FROM campus_requests WHERE request_id = $1', [requestId]);
        const request = reqData.rows[0];

        if (!request || request.fulfiller_id !== req.user.userId) {
            return res.status(403).json({ status: 'DENIED', message: 'Only structural lender can verify return sequence closure.' });
        }

        // Close transaction state completely
        await dbPool.query("UPDATE campus_requests SET status = 'CLOSED', resolved_at = NOW() WHERE request_id = $1", [requestId]);
        
        // Transfer +50 Karma Points to Lender
        await dbPool.query("UPDATE users SET karma_points = karma_points + 50 WHERE user_id = $1", [request.fulfiller_id]);

        // Submit Peer Rating Metrics
        if (ratingStars) {
            await dbPool.query("UPDATE users SET rating_sum = rating_sum + $1, rating_count = rating_count + 1 WHERE user_id = $2", [parseInt(ratingStars), request.requester_id]);
        }

        return res.status(200).json({ status: 'SUCCESS', message: 'Vault closed. Rewards distributed.' });
    } catch (err) { return res.status(500).json({ status: 'DB_ERROR', error: err.message }); }
});

app.get('/api/users/me', authenticateToken, async (req, res) => {
    const user = await dbPool.query(`
        SELECT *, CASE WHEN rating_count > 0 THEN ROUND((rating_sum::numeric / rating_count), 1) ELSE 5.0 END as calculated_rating 
        FROM users WHERE user_id = $1`, [req.user.userId]);
    res.json({ status: 'SUCCESS', user: user.rows[0] });
});

app.listen(5000, () => console.log('🚀 Ultimate 10-Feature System Engine Live [Port 5000]'));