import { admin, initializeScriptFirestore } from "./firebase-admin";
import { cleanupRoommateDocuments } from "./roommate-cleanup";

const QUERY_LIMIT = 100;
const FIRESTORE_FAILED_PRECONDITION = 9;
const MAX_PRECONDITION_RETRIES = 2;

async function cleanupExpiredFirestoreDocuments() {
  try {
    const db = await initializeScriptFirestore();
    const now = admin.firestore.Timestamp.now();

    console.log("\nFirestore 만료 문서 정리 시작\n");

    const meetResult = await cleanupMeetRooms(db, now);
    await deleteExpiredDocuments(db, "shuttle_pilot_receipts", now);
    await deleteExpiredDocuments(db, "shuttle_pilot_state", now);
    await deleteExpiredDocuments(db, "shuttle_history_imports", now);
    await deleteExpiredDocuments(db, "shuttle_eta", now);
    const roommates = await cleanupRoommateDocuments(db, now);
    const deletedTimetableShares = await deleteExpiredDocuments(
      db,
      "timetable_shares",
      now,
    );
    const deletedRateLimits = await deleteExpiredDocuments(
      db,
      "api_rate_limits",
      now,
    );
    const deletedNotificationLocks = await deleteExpiredDocuments(
      db,
      "notification_send_locks",
      now,
    );
    const deletedSentNotifications = await deleteExpiredDocuments(
      db,
      "notifications_sent",
      now,
    );
    const deletedScheduledNotifications = await deleteExpiredDocuments(
      db,
      "notifications_scheduled",
      now,
    );
    const deletedAdminAuditLogs = await deleteExpiredDocuments(
      db,
      "admin_audit_logs",
      now,
    );

    console.log(
      [
        "\n정리 완료:",
        `일정 방 ${meetResult.rooms}개`,
        `참여자 문서 ${meetResult.participants}개`,
        `룸메이트 세션 ${roommates.sessions}개`,
        `룸메이트 글 ${roommates.posts}개`,
        `룸메이트 신고 ${roommates.reports}개`,
        `룸메이트 작성자 상태 ${roommates.owners}개`,
        `공유 시간표 ${deletedTimetableShares}개`,
        `API 요청 제한 문서 ${deletedRateLimits}개`,
        `알림 중복 방지 잠금 ${deletedNotificationLocks}개 삭제\n`,
        `알림 발송 기록 ${deletedSentNotifications}개`,
        `알림 예약 실행 기록 ${deletedScheduledNotifications}개`,
        `관리자 감사 기록 ${deletedAdminAuditLogs}개 삭제\n`,
      ].join(" "),
    );
  } catch (error) {
    console.error("Firestore 만료 문서 정리 실패:", error);
    process.exit(1);
  }
}

async function cleanupMeetRooms(
  db: admin.firestore.Firestore,
  now: admin.firestore.Timestamp,
) {
  let deletedRooms = 0;
  let deletedParticipants = 0;

  while (true) {
    const snapshot = await db
      .collection("meet_rooms")
      .where("expires_at", "<=", now)
      .limit(QUERY_LIMIT)
      .get();

    if (snapshot.empty) {
      break;
    }

    for (const roomDoc of snapshot.docs) {
      const participantsDeleted = await deleteParticipants(db, roomDoc.ref);
      await roomDoc.ref.delete();

      deletedRooms++;
      deletedParticipants += participantsDeleted;
    }
  }

  return {
    rooms: deletedRooms,
    participants: deletedParticipants,
  };
}

export async function deleteExpiredDocuments(
  db: admin.firestore.Firestore,
  collectionName: string,
  now: admin.firestore.Timestamp,
): Promise<number> {
  let deleted = 0;
  let preconditionRetries = 0;

  while (true) {
    const snapshot = await db
      .collection(collectionName)
      .where("expires_at", "<=", now)
      .limit(QUERY_LIMIT)
      .get();

    if (snapshot.empty) {
      return deleted;
    }

    const batch = db.batch();
    for (const document of snapshot.docs) {
      // Reused rate-limit and lock documents may be renewed after the expiry query.
      batch.delete(document.ref, { lastUpdateTime: document.updateTime });
    }

    try {
      await batch.commit();
    } catch (error) {
      if (!(error instanceof Error) || !("code" in error) ||
          error.code !== FIRESTORE_FAILED_PRECONDITION ||
          preconditionRetries >= MAX_PRECONDITION_RETRIES) {
        throw error;
      }
      // Reread expiry and update times after a concurrent renewal invalidates the batch.
      preconditionRetries++;
      continue;
    }
    preconditionRetries = 0;
    deleted += snapshot.size;
    console.log(`${collectionName}: ${snapshot.size}개 삭제`);
  }
}

async function deleteParticipants(
  db: admin.firestore.Firestore,
  roomRef: admin.firestore.DocumentReference,
): Promise<number> {
  let deleted = 0;

  while (true) {
    const snapshot = await roomRef.collection("participants").limit(450).get();
    if (snapshot.empty) {
      return deleted;
    }

    const batch = db.batch();
    for (const participantDoc of snapshot.docs) {
      batch.delete(participantDoc.ref);
    }

    await batch.commit();
    deleted += snapshot.size;
  }
}

if (typeof require !== "undefined" && require.main === module) {
  cleanupExpiredFirestoreDocuments();
}
