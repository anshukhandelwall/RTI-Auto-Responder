import { UserModel } from "./User";
import { DepartmentModel } from "./Department";
import { RtiApplicationModel } from "./RtiApplication";
import { AiDraftModel } from "./AiDraft";
import { RtiResponseModel } from "./RtiResponse";
import { NotificationModel } from "./Notification";
import { AuditLogModel } from "./AuditLog";
import { DocumentEmbeddingModel } from "./DocumentEmbedding";
import { SystemSettingModel } from "./SystemSetting";

export {
  UserModel,
  DepartmentModel,
  RtiApplicationModel,
  AiDraftModel,
  RtiResponseModel,
  NotificationModel,
  AuditLogModel,
  DocumentEmbeddingModel,
  SystemSettingModel,
};

export async function ensureAllIndexes(): Promise<void> {
  await Promise.all([
    UserModel.syncIndexes(),
    DepartmentModel.syncIndexes(),
    RtiApplicationModel.syncIndexes(),
    AiDraftModel.syncIndexes(),
    RtiResponseModel.syncIndexes(),
    NotificationModel.syncIndexes(),
    AuditLogModel.syncIndexes(),
    DocumentEmbeddingModel.syncIndexes(),
    SystemSettingModel.syncIndexes(),
  ]);
}
