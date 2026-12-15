// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();

// 로그인 여부 확인 기능
router.use((req, res, next) => {

    // 로그인하지 않은 경우 로그인 페이지로 이동
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    next();
});

// 게시글 작성자 확인 기능
async function checkWriter(req, res, next) {

    const idx = req.params.idx;
    const userid = req.session.userid;

    // 로그인 여부 확인하기
    if (!userid) {
        return res.redirect('/users/login');
    }

    // 게시글 번호 확인하기
    if (!/^\d+$/.test(idx)) {
        return res.status(400).send('잘못된 글 번호입니다.');
    }

    let dbConn = require('../db/dbConnect');

    try {

        // 게시글 조회하기
        let sql = 'SELECT * FROM board WHERE idx = ?';

        let [rows] = await dbConn.query(sql, [idx]);

        // 게시글 존재 여부 확인하기
        if (rows.length === 0) {
            return res.status(404).send('글이 존재하지 않습니다.');
        }

        // 작성자 확인하기
        if (rows[0].userid !== userid) {
            return res.status(403).send('작성자만 수정 또는 삭제할 수 있습니다.');
        }

        // 조회한 게시글 정보 저장하기
        req.board = rows[0];
        
        next();

    } catch (err) {

        console.error('작성자 확인 오류:', err);

        return res.status(500).send('작성자 확인 오류');

    }

}

// 세션을 활용한 글쓰기
router.route('/write')

// 글쓰기 화면 출력
.get((req, res) => {

    // 로그인한 사용자 아이디를 글쓰기 화면에 전달
    return res.render('write', {
        userid: req.session.userid
    });

})

// 글쓰기 처리
.post(async (req, res) => {

    // 세션에서 로그인한 사용자 아이디 가져오기
    const userid = req.session.userid;

    // 사용자가 입력한 제목과 내용 가져오기
    const {title, content} = req.body;

    // 필수 입력값 확인하기
    if (!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');

    // 글 등록
    try {

        let sql = `
            insert into board
            values(NULL, ?, ?, ?, 0, now(), '')
        `;

        let [results] = await dbConn.query(sql, [
            userid,
            title,
            content
        ]);

        console.log('글쓰기 성공:', results);

        // 글 작성 후 목록 페이지로 이동하기
        return res.redirect('/board/list');

    } catch(err) {

        console.error('쿼리 실행 오류:', err);
        return res.status(500).send('글쓰기 오류');
    }

});

// 리스트 페이지
router.route('/list{/*page}') //선택적 파라미터로 page 값 받기
.get(async (req,res)=>{
    let page = req.params.page  || 0; //page가 없으면 0
    // db 연결
    let dbConn = require('../db/dbConnect');
    // 전체 글의 수 확인
    let totalCount = 0; // 전체 글 수
    let pageCount = 5; // 페이지당 글 수
    let totalPage = 0; // 전체 페이지 수
    let offset = 0; // 페이지의 첫 글의 위치
    try{
        let sql = 'select count(*) as cnt from board'; //전체 레코드 수 조회
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if (page < 0) page = 0;
        if (page >= totalPage) page = totalPage-1;
        offset = page * pageCount;
    } catch (err) {
        console.error('전체 글 개수 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');

    }
    //해당 페이지의 글 목록 조회
    try {
        //let sql = `select * from board order by idx desc limit ${offset}, ${pageCount}`;
        let sql = `select idx, userid, title, reg_date, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage});
    } catch (err){
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

});

// 글 보기 및 조회수 증가
router.route('/view/:idx')
.get(async (req, res) => {

    // 글번호 받기
    let idx = req.params.idx;

    // 로그인한 사용자 아이디 가져오기
    let userid = req.session.userid;

    // 원래 목록 페이지 번호 받기
    let page = Number(req.query.page ?? 0);

    if (!Number.isSafeInteger(page) || page < 0) {
        page = 0;
    }

    // 게시글 번호 확인하기
    if (!/^\d+$/.test(idx)) {
        return res.status(400).send('잘못된 글 번호입니다.');
    }

    // DB 연결
    let dbConn = require('../db/dbConnect');

    try {

        // 작성자가 아니면 조회수 1 증가
        let hitSql = `
            update board
            set hit = hit + 1
            where idx = ? and userid <> ?
        `;

        await dbConn.query(hitSql, [idx, userid]);

        // 조회수가 반영된 게시글 불러오기
        let sql = 'select * from board where idx = ?';

        let [rows] = await dbConn.query(sql, [idx]);

        // 게시글 있는지 확인하기
        if (rows.length == 0) {
            return res.status(404).send('글이 존재하지 않습니다.');
        }

        // 게시글 정보, 목록 페이지 번호, 로그인 아이디 전달하기
        return res.render('view', {
            row: rows[0],
            page: page,
            loginUserid: userid
        });

    } catch(err) {

        console.error(`${idx} 번호글 조회 오류:`, err);
        return res.status(500).send('글 조회 오류');

    }

});

// 글 수정
router.route('/edit/:idx')

// 작성자 확인 후 글수정 화면 출력
.get(checkWriter, (req, res) => {

    return res.render('edit', {
        row: req.board
    });

})

// 작성자 확인 후 글수정 처리
.post(checkWriter, async (req, res) => {

    // 게시글 번호 가져오기
    let idx = req.params.idx;

    // 세션에서 로그인한 사용자 아이디 가져오기
    let userid = req.session.userid;

    // 수정할 제목과 내용 가져오기
    let {title, content} = req.body;

    if (!title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // DB 연결
    let dbConn = require('../db/dbConnect');

    try {

        // 글 수정 쿼리
        let sql = `
            update board
            set title = ?, content = ?
            where idx = ? and userid = ?
        `;

        let [results] = await dbConn.query(sql, [
            title,
            content,
            idx,
            userid
        ]);

        console.log('글 수정 성공:', results);

        // 글 수정 후 목록 페이지로 이동
        return res.redirect('/board/list');

    } catch(err) {
        console.error('update 쿼리 오류:', err);
        return res.status(500).send('글 수정 오류');
    }
});


// 글 삭제
router.route('/del/:idx')

// 작성자 확인 후 삭제 확인 화면 출력
.get(checkWriter, (req, res) => {

    let idx = req.params.idx;

    return res.render('del', {idx: idx});

})

// 작성자 확인 후 글 삭제 처리
.post(checkWriter, async (req, res) => {

    // 게시글 번호 가져오기
    let idx = req.params.idx;

    // 세션에서 로그인한 사용자 아이디 가져오기
    let userid = req.session.userid;

    // DB 연결
    let dbConn = require('../db/dbConnect');

    try {

        // 글 삭제 쿼리
        let sql = 'delete from board where idx = ? and userid = ?';

        let [results] = await dbConn.query(sql, [idx, userid]);

        // 삭제 여부 확인
        if (results.affectedRows === 0) {
            return res.status(404).send('삭제할 글이 없습니다.');
        }

        console.log('글 삭제 성공:', results);

        // 글 삭제 후 목록 페이지로 이동
        return res.redirect('/board/list');

    } catch(err) {
        console.error('delete 쿼리 오류:', err);
        return res.status(500).send('글 삭제 오류');
    }

});

// 모듈 내보내기
module.exports = router;