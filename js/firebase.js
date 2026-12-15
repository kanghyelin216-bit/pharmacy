// Firebase 인증(Auth) + 데이터베이스(Firestore) 모음
import { CONFIG } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, setDoc, getDoc, updateDoc, deleteDoc,
  collection, onSnapshot, query, orderBy, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(CONFIG.FIREBASE);
const auth = getAuth(app);
const db = getFirestore(app);

// ---------- 인증 ----------
/** 회원가입: 이메일(ID) + 비밀번호 + 이름. 이름은 Auth 프로필과 Firestore(users/{uid}) 양쪽에 저장 */
export async function signUp(email, password, name) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  await setDoc(doc(db, "users", cred.user.uid), { name, email, createdAt: serverTimestamp() });
  return { uid: cred.user.uid, email, name };
}
export const logIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const logOut = () => signOut(auth);

/** 로그인 상태 감시. 콜백에는 {uid, email, name} 또는 null 이 전달됩니다. */
export function watchAuth(callback) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) return callback(null);
    let name = user.displayName;
    if (!name) {
      const snap = await getDoc(doc(db, "users", user.uid));
      name = snap.exists() ? snap.data().name : "";
    }
    callback({ uid: user.uid, email: user.email, name });
  });
}

// ---------- 북마크 + 한줄 메모 (users/{uid}/bookmarks/{hpid}) ----------
const bmCol = (uid) => collection(db, "users", uid, "bookmarks");
const bmDoc = (uid, id) => doc(db, "users", uid, "bookmarks", id);

export function watchBookmarks(uid, callback) {
  const q = query(bmCol(uid), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export function addBookmark(uid, p) {
  return setDoc(bmDoc(uid, p.hpid), {
    hpid: p.hpid, name: p.name, addr: p.addr, tel: p.tel,
    lat: p.lat, lon: p.lon, hours: p.hours,
    memo: "", createdAt: serverTimestamp(),
  });
}
export const saveMemo = (uid, id, memo) => updateDoc(bmDoc(uid, id), { memo, updatedAt: serverTimestamp() });
export const removeBookmark = (uid, id) => deleteDoc(bmDoc(uid, id));
