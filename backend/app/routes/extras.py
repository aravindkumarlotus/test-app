"""Extra module routes — Songs, Quizzes."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_role, require_church_membership
from app.models.user import User
from app.models.extras import Song, Quiz, QuizQuestion
from app.schemas.schemas import SongCreate, QuizCreate

router = APIRouter(prefix="/api/extras", tags=["Extras"])


# ─── Songs ────────────────────────────────────────────────────────────────

@router.get("/{church_id}/songs")
def list_songs(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    query = db.query(Song).filter(Song.church_id == church_id)
    total = query.count()
    songs = query.offset((page - 1) * per_page).limit(per_page).all()
    return {
        "items": [
            {"id": s.id, "title": s.title, "lyrics": s.lyrics, "author": s.author}
            for s in songs
        ],
        "total": total,
    }


@router.post("/{church_id}/songs")
def create_song(
    church_id: int,
    data: SongCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    song = Song(church_id=church_id, **data.model_dump())
    db.add(song)
    db.commit()
    db.refresh(song)
    return {"id": song.id, "title": song.title}


@router.delete("/{church_id}/songs/{song_id}")
def delete_song(
    church_id: int,
    song_id: int,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    from app.core.permissions import is_member_of_church
    if not is_member_of_church(user.id, church_id, db):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    song = db.query(Song).filter(Song.id == song_id, Song.church_id == church_id).first()
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    db.delete(song)
    db.commit()
    return {"message": "Song deleted"}


# ─── Quizzes ──────────────────────────────────────────────────────────────

@router.get("/{church_id}/quizzes")
def list_quizzes(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    quizzes = db.query(Quiz).filter(Quiz.church_id == church_id).all()
    return [
        {
            "id": q.id, "title": q.title,
            "question_count": len(q.questions),
        }
        for q in quizzes
    ]


@router.get("/{church_id}/quizzes/{quiz_id}")
def get_quiz(
    church_id: int,
    quiz_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id, Quiz.church_id == church_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return {
        "id": quiz.id, "title": quiz.title,
        "question_count": len(quiz.questions),
        "questions": [
            {
                "id": q.id, "question": q.question,
                "option_a": q.option_a, "option_b": q.option_b,
                "option_c": q.option_c, "option_d": q.option_d,
                "correct_option": q.correct_option,
            }
            for q in quiz.questions
        ],
    }


@router.post("/{church_id}/quizzes")
def create_quiz(
    church_id: int,
    data: QuizCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    quiz = Quiz(church_id=church_id, title=data.title, created_by=user.id)
    db.add(quiz)
    db.flush()

    for q_data in data.questions:
        q = QuizQuestion(quiz_id=quiz.id, **q_data.model_dump())
        db.add(q)

    db.commit()
    db.refresh(quiz)
    return {"id": quiz.id, "title": quiz.title, "question_count": len(quiz.questions)}


@router.delete("/{church_id}/quizzes/{quiz_id}")
def delete_quiz(
    church_id: int,
    quiz_id: int,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    from app.core.permissions import is_member_of_church
    if not is_member_of_church(user.id, church_id, db):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id, Quiz.church_id == church_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    db.delete(quiz)
    db.commit()
    return {"message": "Quiz deleted"}
