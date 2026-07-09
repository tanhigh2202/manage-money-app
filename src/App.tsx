import { Camera, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, ImagePlus, Pencil, Plus, Trash2, UserRoundCheck, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { deletePost, loadPosts, savePost } from './storage';
import type { DraftPost, ExpensePost, ViewMode } from './types';
import { followers, formatVnd, isHiddenFromFriends, monthKey, monthKeyFromInput, monthLabel, readImageAsDataUrl, shiftMonth, todayInputValue } from './utils';

const emptyDraft = (): DraftPost => ({
  imageDataUrl: '',
  priceVnd: 0,
  purchaseDate: todayInputValue(),
  visibleToFollowerIds: followers.map((friend) => friend.id),
  caption: '',
  location: '',
  tags: [],
});

export function App() {
  const [posts, setPosts] = useState<ExpensePost[]>([]);
  const [draft, setDraft] = useState<DraftPost>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('feed');
  const [selectedMonth, setSelectedMonth] = useState(monthKey(new Date()));
  const [tagText, setTagText] = useState('');
  const [status, setStatus] = useState('Loading your local posts...');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    loadPosts()
      .then((saved) => {
        setPosts(saved);
        setStatus(saved.length ? 'Ready' : 'No posts yet');
      })
      .catch(() => setStatus('IndexedDB is unavailable in this browser'));
  }, []);

  useEffect(() => {
    if (!cameraOn) return;

    let stream: MediaStream | null = null;
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera is not supported in this browser');
        setCameraOn(false);
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setCameraError('');
        setStatus('Camera ready');
      } catch {
        setCameraError('Allow camera access to take a photo directly');
        setCameraOn(false);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOn]);

  const currentMonthPosts = useMemo(
    () => posts.filter((post) => monthKeyFromInput(post.purchaseDate) === selectedMonth),
    [posts, selectedMonth],
  );

  const monthTotal = useMemo(
    () => currentMonthPosts.reduce((sum, post) => sum + post.priceVnd, 0),
    [currentMonthPosts],
  );

  const friendVisiblePosts = posts.filter((post) => !isHiddenFromFriends(post));
  const archivedPosts = posts.filter((post) => isHiddenFromFriends(post));

  const resetComposer = () => {
    setDraft(emptyDraft());
    setTagText('');
    setEditingId(null);
    setCameraOn(false);
    setCameraError('');
  };

  const handleImage = async (file?: File) => {
    if (!file) return;
    const imageDataUrl = await readImageAsDataUrl(file);
    setDraft((current) => ({ ...current, imageDataUrl }));
    setStatus('Photo added');
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera is still warming up');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');

    if (!context) {
      setCameraError('Could not capture this photo');
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    setDraft((current) => ({ ...current, imageDataUrl: canvas.toDataURL('image/jpeg', 0.92) }));
    setCameraOn(false);
    setCameraError('');
    setStatus('Photo captured. Add the price and post.');
  };

  const toggleFollower = (id: string) => {
    setDraft((current) => {
      const selected = current.visibleToFollowerIds.includes(id);
      return {
        ...current,
        visibleToFollowerIds: selected
          ? current.visibleToFollowerIds.filter((friendId) => friendId !== id)
          : [...current.visibleToFollowerIds, id],
      };
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.imageDataUrl || draft.priceVnd <= 0 || draft.visibleToFollowerIds.length === 0) {
      setStatus('Add a photo, price, and at least one follower');
      return;
    }

    const now = new Date().toISOString();
    const post: ExpensePost = {
      ...draft,
      id: editingId ?? crypto.randomUUID(),
      tags: tagText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      createdAt: editingId ? posts.find((item) => item.id === editingId)?.createdAt ?? now : now,
      updatedAt: now,
    };

    await savePost(post);
    setPosts((current) => [post, ...current.filter((item) => item.id !== post.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setStatus(editingId ? 'Post updated' : 'Posted to followers');
    resetComposer();
    setView('feed');
  };

  const startEdit = (post: ExpensePost) => {
    setDraft({
      imageDataUrl: post.imageDataUrl,
      priceVnd: post.priceVnd,
      purchaseDate: post.purchaseDate,
      visibleToFollowerIds: post.visibleToFollowerIds,
      caption: post.caption,
      location: post.location,
      tags: post.tags,
    });
    setTagText(post.tags.join(', '));
    setEditingId(post.id);
    setView('compose');
  };

  const removePost = async (id: string) => {
    await deletePost(id);
    setPosts((current) => current.filter((post) => post.id !== id));
    setStatus('Post deleted');
  };

  return (
    <main className="app-shell">
      <section className="phone-frame" aria-label="SpendLocket local app">
        <header className="topbar">
          <div>
            <p className="eyebrow">SpendLocket</p>
            <h1>Share the little things you bought.</h1>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" type="button" aria-label="Open camera" onClick={() => { setView('compose'); setCameraOn(true); }}>
              <Camera size={20} />
            </button>
            <button className="icon-button primary" type="button" aria-label="Create post" onClick={() => setView('compose')}>
              <Plus size={22} />
            </button>
          </div>
        </header>

        <section className="summary-strip">
          <button className="icon-button" type="button" aria-label="Previous month" onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}>
            <ChevronLeft size={18} />
          </button>
          <div>
            <span>{monthLabel(selectedMonth)}</span>
            <strong>{formatVnd(monthTotal)}</strong>
          </div>
          <button className="icon-button" type="button" aria-label="Next month" onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}>
            <ChevronRight size={18} />
          </button>
        </section>

        <nav className="tabs" aria-label="Primary">
          <button className={view === 'feed' ? 'active' : ''} onClick={() => setView('feed')} type="button"><Camera size={17} />Feed</button>
          <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')} type="button"><ChartNoAxesColumnIncreasing size={17} />Month</button>
          <button className={view === 'archive' ? 'active' : ''} onClick={() => setView('archive')} type="button"><UserRoundCheck size={17} />Mine</button>
        </nav>

        <div className="status" aria-live="polite">{status}</div>

        {view === 'compose' && (
          <form className="composer" onSubmit={handleSubmit}>
            {cameraOn ? (
              <section className="camera-panel" aria-label="Direct camera capture">
                <video ref={videoRef} autoPlay muted playsInline />
                <div className="camera-actions">
                  <button className="icon-button" type="button" aria-label="Close camera" onClick={() => setCameraOn(false)}>
                    <X size={20} />
                  </button>
                  <button className="shutter-button" type="button" aria-label="Capture photo" onClick={capturePhoto}>
                    <Camera size={26} />
                  </button>
                  <label className="icon-button" aria-label="Upload instead">
                    <ImagePlus size={20} />
                    <input accept="image/*" capture="environment" type="file" onChange={(event) => handleImage(event.target.files?.[0])} />
                  </label>
                </div>
                {cameraError && <p className="camera-error">{cameraError}</p>}
              </section>
            ) : (
              <div className="photo-tools">
                <button className="camera-start" type="button" onClick={() => setCameraOn(true)}>
                  <Camera size={22} />
                  Take photo now
                </button>
                <label className="image-picker">
                  {draft.imageDataUrl ? <img src={draft.imageDataUrl} alt="Selected purchase" /> : <span><ImagePlus size={34} />Add purchase photo</span>}
                  <input accept="image/*" capture="environment" type="file" onChange={(event) => handleImage(event.target.files?.[0])} />
                </label>
              </div>
            )}

            <div className="field-grid">
              <label>Price in VND<input inputMode="numeric" min="0" type="number" value={draft.priceVnd || ''} onChange={(event) => setDraft({ ...draft, priceVnd: Number(event.target.value) })} /></label>
              <label>Purchase date<input type="date" value={draft.purchaseDate} onChange={(event) => setDraft({ ...draft, purchaseDate: event.target.value })} /></label>
            </div>

            <label>Caption<textarea rows={3} value={draft.caption} onChange={(event) => setDraft({ ...draft, caption: event.target.value })} placeholder="Coffee with Linh, tiny joy..." /></label>
            <label>Location<input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} placeholder="District 1, HCMC" /></label>
            <label>Tags<input value={tagText} onChange={(event) => setTagText(event.target.value)} placeholder="food, coffee, weekend" /></label>

            <fieldset>
              <legend>Followers who can see this</legend>
              <div className="friend-grid">
                {followers.map((friend) => (
                  <button className={draft.visibleToFollowerIds.includes(friend.id) ? 'selected' : ''} key={friend.id} onClick={() => toggleFollower(friend.id)} type="button">
                    <span style={{ background: friend.color }}>{friend.name.slice(0, 1)}</span>
                    {friend.name}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="action-row">
              <button className="ghost" type="button" onClick={() => { resetComposer(); setView('feed'); }}>Cancel</button>
              <button className="submit" type="submit">{editingId ? 'Save changes' : 'Post'}</button>
            </div>
          </form>
        )}

        {view === 'feed' && <PostList emptyText="Your followers feed is waiting for a first post." posts={friendVisiblePosts} onEdit={startEdit} onDelete={removePost} />}
        {view === 'month' && <MonthlyView posts={currentMonthPosts} selectedMonth={selectedMonth} total={monthTotal} onEdit={startEdit} onDelete={removePost} />}
        {view === 'archive' && <PostList emptyText="Archived one-year-old posts will stay visible here." posts={archivedPosts.length ? archivedPosts : posts} onEdit={startEdit} onDelete={removePost} archiveMode />}
      </section>
    </main>
  );
}

function MonthlyView({ posts, selectedMonth, total, onEdit, onDelete }: { posts: ExpensePost[]; selectedMonth: string; total: number; onEdit: (post: ExpensePost) => void; onDelete: (id: string) => void }) {
  return (
    <section>
      <div className="month-hero">
        <span>{posts.length} purchases</span>
        <strong>{formatVnd(total)}</strong>
        <p>{monthLabel(selectedMonth)}</p>
      </div>
      <PostList emptyText="No spending captured for this month yet." posts={posts} onEdit={onEdit} onDelete={onDelete} compact />
    </section>
  );
}

function PostList({ posts, emptyText, compact = false, archiveMode = false, onEdit, onDelete }: { posts: ExpensePost[]; emptyText: string; compact?: boolean; archiveMode?: boolean; onEdit: (post: ExpensePost) => void; onDelete: (id: string) => void }) {
  if (!posts.length) {
    return <p className="empty-state">{emptyText}</p>;
  }

  return (
    <section className={compact ? 'post-list compact' : 'post-list'}>
      {posts.map((post) => {
        const visibleFriends = followers.filter((friend) => post.visibleToFollowerIds.includes(friend.id));
        return (
          <article className="post-card" key={post.id}>
            <img src={post.imageDataUrl} alt={post.caption || 'Purchased item'} />
            <div className="post-overlay">
              <div>
                <strong>{formatVnd(post.priceVnd)}</strong>
                <span>{new Date(`${post.purchaseDate}T00:00:00`).toLocaleDateString()}</span>
              </div>
              {archiveMode && isHiddenFromFriends(post) && <em>Hidden from followers</em>}
            </div>
            <div className="post-body">
              <p>{post.caption || 'No caption'}</p>
              <span>{post.location || 'No location'}</span>
              <div className="tag-row">
                {post.tags.map((tag) => <small key={tag}>#{tag}</small>)}
              </div>
              <div className="post-footer">
                <div className="avatar-stack" aria-label="Visible followers">
                  {visibleFriends.map((friend) => <span key={friend.id} style={{ background: friend.color }}>{friend.name.slice(0, 1)}</span>)}
                </div>
                <div className="post-actions">
                  <button aria-label="Edit post" className="icon-button" onClick={() => onEdit(post)} type="button"><Pencil size={16} /></button>
                  <button aria-label="Delete post" className="icon-button danger" onClick={() => onDelete(post.id)} type="button"><Trash2 size={16} /></button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
