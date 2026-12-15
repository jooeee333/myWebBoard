const express = require('express');
const router = express.Router();
const dbConn = require('../db/dbConnect');

router.use((req, res, next) => {

    if (!req.session.userid) {
        return res.status(401).json({
            message: '로그인이 필요합니다.'
        });
    }

    next();

});

function validIdx(value) {
    return /^\d+$/.test(value)
        && Number.isSafeInteger(Number(value))
        && Number(value) > 0;
}

function getContent(req) {

    if (typeof req.body?.content !== 'string') {
        return '';
    }

    return req.body.content.trim();

}

async function checkCommentWriter(req, res, next) {

    const idx = req.params.idx;
    const userid = req.session.userid;

    if (!validIdx(idx)) {
        return res.status(400).json({
            message: '잘못된 댓글 번호입니다.'
        });
    }

    try {

        let sql = `
            SELECT idx, board_idx, userid
            FROM comments
            WHERE idx = ?
        `;

        let [rows] = await dbConn.query(sql, [idx]);

        if (rows.length === 0) {
            return res.status(404).json({
                message: '댓글이 존재하지 않습니다.'
            });
        }

        if (rows[0].userid !== userid) {
            return res.status(403).json({
                message: '본인이 작성한 댓글만 수정 및 삭제할 수 있습니다.'
            });
        }

        req.comment = rows[0];

        next();

    } catch (err) {

        console.error('댓글 작성자 확인 오류:', err);

        return res.status(500).json({
            message: '댓글 작성자 확인 오류'
        });

    }

}

router.get('/list/:boardIdx', async (req, res) => {

    const boardIdx = req.params.boardIdx;

    if (!validIdx(boardIdx)) {
        return res.status(400).json({
            message: '잘못된 게시글 번호입니다.'
        });
    }

    try {

        let sql = `
            SELECT
                idx,
                board_idx,
                userid,
                content,
                DATE_FORMAT(
                    reg_date,
                    '%Y-%m-%d %H:%i:%s'
                ) AS reg_date,
                DATE_FORMAT(
                    update_date,
                    '%Y-%m-%d %H:%i:%s'
                ) AS update_date
            FROM comments
            WHERE board_idx = ?
            ORDER BY idx ASC
        `;

        let [rows] = await dbConn.query(sql, [boardIdx]);

        const comments = rows.map(row => ({
            ...row,
            isWriter: row.userid === req.session.userid
        }));

        return res.json({
            comments: comments
        });

    } catch (err) {

        console.error('댓글 조회 오류:', err);

        return res.status(500).json({
            message: '댓글 조회 오류'
        });

    }

});

router.post('/write/:boardIdx', async (req, res) => {

    const boardIdx = req.params.boardIdx;
    const userid = req.session.userid;
    const content = getContent(req);

    if (!validIdx(boardIdx)) {
        return res.status(400).json({
            message: '잘못된 게시글 번호입니다.'
        });
    }

    if (!content || content.length > 2000) {
        return res.status(400).json({
            message: '댓글을 1자 이상 2000자 이하로 입력해주세요.'
        });
    }

    try {

        let sql = `
            INSERT INTO comments
                (board_idx, userid, content, reg_date)
            SELECT idx, ?, ?, NOW()
            FROM board
            WHERE idx = ?
        `;

        let [results] = await dbConn.query(sql, [
            userid,
            content,
            boardIdx
        ]);

        if (results.affectedRows === 0) {
            return res.status(404).json({
                message: '게시글이 존재하지 않습니다.'
            });
        }

        return res.status(201).json({
            message: '댓글이 등록되었습니다.'
        });

    } catch (err) {

        console.error('댓글 등록 오류:', err);

        return res.status(500).json({
            message: '댓글 등록 오류'
        });

    }

});

router.post('/edit/:idx', checkCommentWriter, async (req, res) => {

    const idx = req.params.idx;
    const userid = req.session.userid;
    const content = getContent(req);

    if (!content || content.length > 2000) {
        return res.status(400).json({
            message: '댓글을 1자 이상 2000자 이하로 입력해주세요.'
        });
    }

    try {

        let sql = `
            UPDATE comments
            SET content = ?, update_date = NOW()
            WHERE idx = ? AND userid = ?
        `;

        await dbConn.query(sql, [
            content,
            idx,
            userid
        ]);

        return res.json({
            message: '댓글이 수정되었습니다.'
        });

    } catch (err) {

        console.error('댓글 수정 오류:', err);

        return res.status(500).json({
            message: '댓글 수정 오류'
        });

    }

});

router.post('/del/:idx', checkCommentWriter, async (req, res) => {

    const idx = req.params.idx;
    const userid = req.session.userid;

    try {

        let sql = `
            DELETE FROM comments
            WHERE idx = ? AND userid = ?
        `;

        let [results] = await dbConn.query(sql, [
            idx,
            userid
        ]);

        if (results.affectedRows === 0) {
            return res.status(404).json({
                message: '삭제할 댓글이 없습니다.'
            });
        }

        return res.json({
            message: '댓글이 삭제되었습니다.'
        });

    } catch (err) {

        console.error('댓글 삭제 오류:', err);

        return res.status(500).json({
            message: '댓글 삭제 오류'
        });

    }

});

module.exports = router;