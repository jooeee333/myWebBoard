const commentSection = document.querySelector('.comment-section');
const commentList = document.getElementById('comment-list');
const commentCount = document.getElementById('comment-count');
const commentForm = document.getElementById('comment-form');
const commentContent = document.getElementById('comment-content');

const boardIdx = commentSection.dataset.boardIdx;

async function requestComment(url, options = {}) {

    const response = await fetch(url, {
        ...options,
        cache: 'no-store'
    });

    if (response.status === 401) {
        location.href = '/users/login';
        throw new Error('로그인이 필요합니다.');
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || '요청 처리 오류');
    }

    return data;

}

function createButton(text, color, clickHandler) {

    const button = document.createElement('button');

    button.type = 'button';
    button.className = `btn-3d ${color}`;
    button.textContent = text;

    button.addEventListener('click', clickHandler);

    return button;

}

function createComment(comment) {

    const item = document.createElement('article');

    item.className = 'comment-item';

    if (comment.isWriter) {
        item.classList.add('my-comment');
    }

    const header = document.createElement('div');
    header.className = 'comment-header';

    const info = document.createElement('div');
    info.className = 'comment-info';

    const userid = document.createElement('span');
    userid.className = 'comment-userid';
    userid.textContent = comment.userid;

    const date = document.createElement('span');
    date.className = 'comment-date';
    date.textContent = comment.reg_date;

    info.append(userid, date);

    if (comment.update_date) {

        const edited = document.createElement('span');

        edited.className = 'comment-edited';
        edited.textContent = '(수정됨)';
        edited.title = comment.update_date;

        info.appendChild(edited);

    }

    header.appendChild(info);

    const body = document.createElement('div');

    body.className = 'comment-body';
    body.textContent = comment.content;

    if (comment.isWriter) {

        const actions = document.createElement('div');
        actions.className = 'comment-actions';

        const editButton = createButton(
            '수정',
            'purple',
            () => {
                showEditForm(comment, item, body, actions);
            }
        );

        const deleteButton = createButton(
            '삭제',
            'red',
            () => {
                deleteComment(comment.idx, deleteButton);
            }
        );

        actions.append(editButton, deleteButton);

        header.appendChild(actions);

    }

    item.append(header, body);

    return item;

}

async function loadComments() {

    try {

        const data = await requestComment(
            `/comments/list/${boardIdx}`
        );

        commentList.replaceChildren();

        commentCount.textContent = data.comments.length;

        if (data.comments.length === 0) {

            const empty = document.createElement('p');

            empty.className = 'comment-empty';
            empty.textContent = '아직 작성된 댓글이 없습니다.';

            commentList.appendChild(empty);

            return;

        }

        data.comments.forEach(comment => {

            const item = createComment(comment);

            commentList.appendChild(item);

        });

    } catch (err) {

        console.error(err);

        commentCount.textContent = '-';
        commentList.textContent = '댓글을 불러오지 못했습니다.';

    }

}

commentForm.addEventListener('submit', async (event) => {

    event.preventDefault();

    const content = commentContent.value.trim();

    if (!content) {
        alert('댓글 내용을 입력해주세요.');
        commentContent.focus();
        return;
    }

    const submitButton = commentForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    try {

        await requestComment(`/comments/write/${boardIdx}`, {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                content: content
            })

        });

        commentContent.value = '';

        await loadComments();

    } catch (err) {

        alert(err.message);

    } finally {

        submitButton.disabled = false;

    }

});

function showEditForm(comment, item, body, actions) {

    if (item.querySelector('.comment-edit-area')) {
        return;
    }

    body.hidden = true;
    actions.style.display = 'none';

    const editArea = document.createElement('div');
    editArea.className = 'comment-edit-area';

    const textarea = document.createElement('textarea');

    textarea.rows = 4;
    textarea.maxLength = 2000;
    textarea.value = comment.content;
    textarea.setAttribute('aria-label', '댓글 수정 내용');

    const buttons = document.createElement('div');

    buttons.className = 'comment-edit-buttons';

    const cancelButton = createButton(
        '취소',
        'yellow',
        () => {

            editArea.remove();

            body.hidden = false;
            actions.style.display = '';

        }
    );

    const saveButton = createButton(
        '저장',
        'green',
        async () => {

            const content = textarea.value.trim();

            if (!content) {
                alert('댓글 내용을 입력해주세요.');
                textarea.focus();
                return;
            }

            saveButton.disabled = true;
            cancelButton.disabled = true;

            try {

                await requestComment(
                    `/comments/edit/${comment.idx}`,
                    {
                        method: 'POST',

                        headers: {
                            'Content-Type': 'application/json'
                        },

                        body: JSON.stringify({
                            content: content
                        })
                    }
                );

                await loadComments();

            } catch (err) {

                alert(err.message);

            } finally {

                saveButton.disabled = false;
                cancelButton.disabled = false;

            }

        }
    );

    buttons.append(cancelButton, saveButton);

    editArea.append(textarea, buttons);

    item.appendChild(editArea);

    textarea.focus();

}

async function deleteComment(idx, button) {

    const result = confirm('정말로 댓글을 삭제하시겠습니까?');

    if (!result) {
        return;
    }

    button.disabled = true;

    try {

        await requestComment(`/comments/del/${idx}`, {

            method: 'POST'

        });

        await loadComments();

    } catch (err) {

        alert(err.message);

    } finally {

        button.disabled = false;

    }

}

loadComments();