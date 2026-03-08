
const express = require('express')
const cors = require('cors')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const multer = require('multer')
const { PrismaClient } = require('@prisma/client')
const http = require('http')
const { Server } = require('socket.io')

const prisma = new PrismaClient()
const app = express()
const server = http.createServer(app)
const io = new Server(server,{cors:{origin:"*"}})

app.use(cors())
app.use(express.json())
app.use('/uploads',express.static('uploads'))

const storage = multer.diskStorage({
 destination:'uploads',
 filename:(req,file,cb)=>cb(null,Date.now()+file.originalname)
})
const upload = multer({storage})

function auth(req,res,next){
 const token=req.headers.authorization
 if(!token) return res.sendStatus(401)
 try{
  const user=jwt.verify(token,'SECRET')
  req.user=user
  next()
 }catch{
  res.sendStatus(403)
 }
}

app.post('/auth/register',async(req,res)=>{
 const {email,password,name}=req.body
 const hash=await bcrypt.hash(password,10)
 const user=await prisma.user.create({
  data:{email,password:hash,name,roleId:1}
 })
 res.json(user)
})

app.post('/auth/login',async(req,res)=>{
 const {email,password}=req.body
 const user=await prisma.user.findUnique({where:{email}})
 if(!user) return res.sendStatus(401)
 const ok=await bcrypt.compare(password,user.password)
 if(!ok) return res.sendStatus(401)
 const token=jwt.sign({id:user.id,role:user.roleId},'SECRET')
 res.json({token})
})

app.get('/orders',auth,async(req,res)=>{
 const orders=await prisma.order.findMany()
 res.json(orders)
})

app.post('/orders',auth,async(req,res)=>{
 const order=await prisma.order.create({data:req.body})
 io.emit('order:new',order)
 res.json(order)
})

app.post('/upload',auth,upload.single('photo'),async(req,res)=>{
 const photo=await prisma.photo.create({
  data:{path:req.file.filename,orderId:Number(req.body.orderId)}
 })
 io.emit('photo:new',photo)
 res.json(photo)
})

app.get('/analytics',auth,async(req,res)=>{
 const orders=await prisma.order.count()
 const users=await prisma.user.count()
 res.json({orders,users})
})

io.on('connection',(socket)=>{
 console.log('client connected')
})

server.listen(4000,()=>console.log('API running'))
