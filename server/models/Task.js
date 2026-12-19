import mongoose from 'mongoose';
const subtaskSchema = new mongoose.Schema({ title:{type:String,required:true,trim:true,maxlength:120}, completed:{type:Boolean,default:false}, completedAt:{type:Date,default:null} },{timestamps:true});
const taskSchema = new mongoose.Schema({
 user:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
 workspace:{type:mongoose.Schema.Types.ObjectId,ref:'Workspace',default:null,index:true},
 project:{type:mongoose.Schema.Types.ObjectId,ref:'Project',default:null},
 title:{type:String,required:true,trim:true,maxlength:120}, description:{type:String,trim:true,maxlength:2000,default:''},
 status:{type:String,enum:['todo','in-progress','completed'],default:'todo',index:true},
 priority:{type:String,enum:['low','medium','high'],default:'medium',index:true}, dueDate:{type:Date,default:null,index:true},
 assignedTo:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},
 startDate:{type:Date,default:null}, endDate:{type:Date,default:null},
 subtasks:{type:[subtaskSchema],default:[]}, dependencies:[{type:mongoose.Schema.Types.ObjectId,ref:'Task'}]
},{timestamps:true});
taskSchema.index({user:1,createdAt:-1});
taskSchema.index({user:1,workspace:1,assignedTo:1});
export default mongoose.model('Task',taskSchema);
