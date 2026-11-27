import mongoose from 'mongoose';

const hostelSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['Boys', 'Girls', 'Co-ed'],
      default: 'Boys',
    },
    rooms: { type: Number, default: 100 },
    capacity: { type: Number, default: 200 },
    occupied: { type: Number, default: 0 },
    wardenName: { type: String, trim: true, default: '' },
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

const DEFAULT_HOSTELS = [
  {
    code: 'ABH',
    name: 'Aryabhata Boys Hostel',
    type: 'Boys',
    rooms: 120,
    capacity: 240,
    occupied: 215,
    wardenName: 'Rajesh Kumar',
  },
  {
    code: 'GGH',
    name: 'Gargi Girls Hostel',
    type: 'Girls',
    rooms: 100,
    capacity: 200,
    occupied: 182,
    wardenName: 'Rajesh Kumar',
  },
  {
    code: 'THR',
    name: 'Tagore Hall of Residence',
    type: 'Boys',
    rooms: 80,
    capacity: 160,
    occupied: 140,
    wardenName: 'Rajesh Kumar',
  },
  {
    code: 'RPH',
    name: 'Ramanujan Postgrad Hall',
    type: 'Co-ed',
    rooms: 60,
    capacity: 120,
    occupied: 98,
    wardenName: 'Rajesh Kumar',
  },
];

hostelSchema.statics.ensureDefaultHostels = async function () {
  const count = await this.countDocuments();
  if (count === 0) {
    await this.insertMany(DEFAULT_HOSTELS);
  }
  return this.find().sort({ name: 1 });
};

const Hostel = mongoose.model('Hostel', hostelSchema);
export default Hostel;
