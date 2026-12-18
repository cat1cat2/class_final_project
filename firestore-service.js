import {
  collection, doc, onSnapshot, query, setDoc, where
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { firestore } from './firebase.js';

// Current MVP uses owner-only activity documents. Guest invitation access will
// be added with a separate participant access flow so member emails stay private.
export function watchOwnerActivities(ownerUid, onData, onError) {
  const q = query(collection(firestore, 'activities'), where('ownerUid', '==', ownerUid));
  return onSnapshot(q, snapshot => {
    onData(snapshot.docs.map(item => {
      const data = item.data();
      return {
        id: item.id,
        name: data.name,
        total: data.totalAmount,
        status: data.status,
        createdAt: data.createdAt,
        joinOpen: data.joinOpen,
        joinTokenHash: data.joinTokenHash || '',
        initialSentAt: data.initialSentAt,
        autoReminderSent: data.autoReminderSent,
        participants: data.participants,
        logs: data.logs
      };
    }));
  }, onError);
}

export function saveOwnerActivity(ownerUid, activity) {
  const record = {
    ownerUid,
    name: activity.name,
    totalAmount: activity.total,
    currency: 'TWD',
    status: activity.status,
    createdAt: activity.createdAt,
    joinOpen: Boolean(activity.joinOpen),
    initialSentAt: activity.initialSentAt || null,
    autoReminderSent: Boolean(activity.autoReminderSent),
    participants: activity.participants.map(p => ({
      id: String(p.id), name: String(p.name), email: String(p.email || ''),
      due: Number(p.due), paid: Number(p.paid)
    })),
    logs: activity.logs.slice(-300).map(item => ({
      text: String(item.text).slice(0, 180), at: String(item.at)
    }))
  };
  if (activity.joinTokenHash) record.joinTokenHash = activity.joinTokenHash;
  return setDoc(doc(firestore, 'activities', activity.id), record);
}
