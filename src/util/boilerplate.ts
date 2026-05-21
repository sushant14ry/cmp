import { createProxyMiddleware } from "http-proxy-middleware"

const getServicePascalCase = (serviceName: string) =>{
    const arr = serviceName.split("-")
    const tmp = arr.map((item)=>{
        const firstLetter = item[0].toUpperCase()
        const restLetters = item.slice(1)
        return firstLetter + restLetters
    })
    return tmp.join("")
}

export const appBoilerPlate = (service: string, PORT: number) =>{
    return [
        `import dotenv from "dotenv"`,
        `dotenv.config() \n`,

        `import mongoose from "mongoose"`,
        `mongoose.connect(process.env.DB!)`,
        `.then(()=>{console.log("${service} - Data is Running")})`,
        `.catch(()=>{console.log("${service} - Failed to connect with Database")}) \n`,

        `import express, { Request, Response } from "express"`,
        `import morgan from "morgan"`,
        `import ${getServicePascalCase(service)}Router from "./${service}.router"`,
        `import cors from "cors" \n`,

        `const app = express()`,
        `const PORT = process.env.PORT || 4000 \n`,

        `app.use(cors({`,
        `\torigin: process.env.CLIENT,`,
        `\tcredentials: true`,
        `})) \n`,

        `app.use(express.json())`,
        `app.use(express.urlencoded({extended: true}))\n`,
        `app.use("/${service}", ${getServicePascalCase(service)}Router)`,

        `app.listen(PORT,()=>{`,
        `\tconsole.log("${service} Service is Running on http://localhost:${PORT}/${service}")`,
        `})`
    ].join("\n")
}

export const routerBoilerPlate = (service:string) =>{
    return [
        `import express, { Request, Response } from "express"`,
        `const ${getServicePascalCase(service)}Router = express.Router() \n`,

       `${getServicePascalCase(service)}Router.get("/", (req: Request, res: Response) => {`,
        `\tres.send("Hello from ${service} service")`,
        `})\n`,

        `export default ${getServicePascalCase(service)}Router`
    ].join("\n")
 }

export const interfaceBoilerPlate = (service: string) =>{
    const Provider = getServicePascalCase(service)
    return [
        `import {Document} from "mongoose"\n`,
        `export interface ${Provider}ModelInterface extends Document{\n`,
        `\t`,
        `}`
    ].join("\n")
}

export const modelBoilerPlate = (service:string) =>{
    const Provider = getServicePascalCase(service)
    return [
        `import {Schema,model} from "mongoose"`,
        `import {${Provider}ModelInterface} from "./${service}.interface"`,
        `const ${Provider}Schema = new Schema<${Provider}ModelInterface>({\n`,
        `\t`,
        `},{timestamps:true})\n`,
        `const ${Provider}Model = model<${Provider}ModelInterface>("${Provider}",${Provider}Schema)`,
       ` export default ${Provider}Model`
    ].join("\n")
}

export const packageBoilerPlate = (service: string) =>{
    const data = {
        "name": service,
        "version": "1.0.0",
        "description": "",
        "main": "index.js",
        "scripts": {
            "dev": "ts-node-dev --respawn --transpile-only src/app.ts",
            "build": "tsc",
            "start": "node dist/app.js"
        },
        "keywords": [],
        "author": "",
        "license": "ISC",
        "type": "commonjs",
        "dependencies": {
            "cors": "^2.8.6",
            "dotenv": "^17.4.2",
            "express": "^5.2.1",
            "mongoose": "^9.6.2",
            "morgan": "^1.10.1"
        },
        "devDependencies": {
            "@types/cors": "^2.8.19",
            "@types/express": "^5.0.6",
            "@types/morgan": "^1.9.10",
            "@types/node": "^25.9.0",
            "ts-node-dev": "^2.0.0",
            "typescript": "^6.0.3"
        }
    }
    return JSON.stringify(data, null, 2)   
}

export const gatewayBoilerPlate = (service:string, port: number) =>{
   return [
     `\n\napp.use("/${service}", createProxyMiddleware({`,
     `\ttarget: "http://localhost:${port}/${service}", `,
     `\tchangeOrigin: true`,
     `}))`
   ].join("\n")
}