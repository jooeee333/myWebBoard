// express 모듈 불러오기
const express = require('express');

//라우트 생성
const router = express.Router();

//라우트 설정
router.route('/reg')
.get((req,res)=>{
    res.render('register');
})
.post(async(req,res)=>{

});

module.exports = router;
