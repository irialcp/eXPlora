import { Schema, model, type Document, type Types } from 'mongoose';

export interface CheckInDocument extends Document {
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  pointsAwarded: number;
  isFirstCheckIn: boolean;
  createdAt: Date;
}

const checkInSchema = new Schema<CheckInDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    pointsAwarded: {
      type: Number,
      required: true,
      min: 0,
    },
    isFirstCheckIn: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Indice unico composto per impedire doppi claim anche con richieste concorrenti
checkInSchema.index({ userId: 1, eventId: 1 }, { unique: true });
// Indice di supporto per lo storico check-in dell'utente ordinato per data
checkInSchema.index({ userId: 1, createdAt: -1 });
// Indice di supporto per verificare rapidamente se esiste già un primo check-in sull'evento
checkInSchema.index({ eventId: 1 });

export const CheckInModel = model<CheckInDocument>('CheckIn', checkInSchema);
