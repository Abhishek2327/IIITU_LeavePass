import mongoose from 'mongoose';

const importErrorItemSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number },
    studentId: { type: String, default: '' },
    email: { type: String, default: '' },
    name: { type: String, default: '' },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const studentImportBatchSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
      unique: true,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    adminName: {
      type: String,
      required: true,
      trim: true,
    },
    hostelId: {
      type: String,
      required: true,
    },
    hostelName: {
      type: String,
      required: true,
      trim: true,
    },
    academicYear: {
      type: String,
      required: true,
      trim: true,
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    totalExtracted: { type: Number, required: true, default: 0 },
    importedCount: { type: Number, required: true, default: 0 },
    duplicateCount: { type: Number, required: true, default: 0 },
    failedCount: { type: Number, required: true, default: 0 },
    errors: [importErrorItemSchema],
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

const StudentImportBatch = mongoose.model('StudentImportBatch', studentImportBatchSchema);
export default StudentImportBatch;
