#!/usr/bin/env node
import dotenv from "dotenv";
dotenv.config();

import chalk from "chalk";
import inquirer from "inquirer";
import fs from "fs";
import path from "path";
import { exec } from 'child_process'
import { appBoilerPlate, gatewayBoilerPlate, interfaceBoilerPlate, modelBoilerPlate, packageBoilerPlate, routerBoilerPlate } from "./util/boilerplate";
import { promisify } from "util";

const log = console.log;

const Exec = promisify(exec)

// This function is used to validate the service name
const validateService = (service:string)=>{
    if(!service || service.length === 0)
        throw new Error('Service name is required')

    const regex = /^[A-Za-z0-9-]+$/;
    const isValid = regex.test(service);
    if(!isValid){
        throw new Error('Space or any symbol not allowed you can use hyphen(-) only')
    }

    return service.toLowerCase()
}

// This function is used to exit the app with a message
const exitApp = (msg: string | null = null) =>{
    const message = chalk.bgGreen.white.bold(msg ||'👋 Goodbye! See you next time! 👋')
    log(message)
    process.exit(0)
}

// This function is used to create a folder if it does not exist
const makeFolder = (path: string) =>{
   const isExist = fs.existsSync(path)
   if(isExist)
    throw new Error(`${path.split("\\").pop()} Service Already exist !`)

   fs.mkdirSync(path)
}

// This function is used to copy files from source to destination
const copyFiles = (files:string[], inputPath: string, outputPath: string) =>{
    files.forEach((file)=>{
       fs.copyFileSync(
        path.join(`${inputPath}`,file),
        path.join(`${outputPath}`,file)
       )
    })
}

// This function is used to get the boilerplate code for the given file type and service name
const getBoilerPlate = (file:string, service:string) =>{
    if(file === ".router.ts")
        return routerBoilerPlate(service)

    if(file === ".interface.ts")
        return interfaceBoilerPlate(service)

    if(file === ".model.ts")
        return modelBoilerPlate(service)

    return ""
}

// This function is used to create files in the src folder
const createFiles = (files: string[], service: string, srcPath: string)=>{
    files.forEach((file)=>{
        const fileName = `${service}${file}`
        const filePath = path.join(srcPath,fileName)
        fs.writeFileSync(filePath, getBoilerPlate(file,service))
    }) 
}

// This function is used to update the last port in the pipeline .env file
const updateLastPort = (pipelinePath: string, newPort: number)=>{
    const envFilePath = path.join(pipelinePath, '.env')
    const envData = fs.readFileSync(envFilePath, 'utf-8')
    const updatedPortString = envData.replace(
        /LAST_PORT\s*=\s*\d+/,
        `LAST_PORT=${newPort}`
    )
   fs.writeFileSync(envFilePath, updatedPortString)
}

// This function is used to create a new .env file for the new service with the updated port and server URL
const createEnvForNewService = (pipelinePath: string, servicePath: string, newPort: number) =>{
    const pipelineEnvPath = path.join(pipelinePath, '.env') // Path of pipeline .env file
    const newEnvPath = path.join(servicePath, '.env') // Path of new service .env file
    const envData = fs.readFileSync(pipelineEnvPath, 'utf-8') // Read the content of pipeline .env file
    const StringChangedAfterPort = envData.replace( 
        /PORT\s*=\s*\d+/,
        `PORT=${newPort}`
    )

    // Split the modified string into lines and update the SERVER variable
    const arr = StringChangedAfterPort.split("\n")
    const modifiedData = arr.map((item)=>{
        if(item.startsWith("LAST_PORT"))
            return null

        if(item.startsWith("SERVER")){
            return `SERVER=http://localhost:${newPort}`
        }

        return item
    }).filter(Boolean)
    const finalData = modifiedData.join("\n")
    fs.writeFileSync(newEnvPath, finalData)
}

const createPackageForNewService = (service: string, servicePath: string) =>{
    const data = packageBoilerPlate(service)
    const newPackagePath = path.join(servicePath, 'package.json')

    fs.writeFileSync(newPackagePath, data) 
}


// This function is used to create a new Dockerfile for the new service with the updated port
const createDockerFileForNewService = (pipelinePath: string, servicePath: string, newPort: number) =>{
    const pipelineDockerFilePath = path.join(pipelinePath, 'Dockerfile') // Path of pipeline Dockerfile
    const newDockerFilePath = path.join(servicePath, 'Dockerfile') // Path of new service .env file
    const dockerFileData = fs.readFileSync(pipelineDockerFilePath, 'utf-8') // Read the content of pipeline .env file
    const replacedWithDocker = dockerFileData.replace( 
        /EXPOSE\s*\d+/, 
        `EXPOSE ${newPort}`
    )
    fs.writeFileSync(newDockerFilePath, replacedWithDocker)
}

const getNewPort = (pipelinePath: string) =>{
    const envPath = path.join(pipelinePath, '.env')
    const envData = fs.readFileSync(envPath, 'utf-8')
    const arr = envData.split("\n")
    const lastPortLine = arr.find((line)=>{
        return line.trimStart().startsWith("LAST_PORT")

    })
    const regExpForPortValue = /LAST_PORT\s*=\s*(\d+)/
    const lastPort = parseInt(lastPortLine?.match(regExpForPortValue)?.[1] || "0")
    return lastPort + 1
}

const addGateway = (gatewayPath: string, serviceName: string, newPort:number) =>{
    const data = gatewayBoilerPlate(serviceName, newPort)
    const input = path.join(gatewayPath, "src", "app.ts")
    fs.appendFileSync(input, data)
}

const addServer = async (gatewayPath: string, serviceName: string)=>{
    const main = path.resolve(gatewayPath, "../../")
    const inputPath = path.join(main, "src", "servers.json")
    const {default: servers} = await import(inputPath)
    servers.push(serviceName)
    fs.writeFileSync(inputPath, JSON.stringify(servers, null, 2))
}

const deleteServer = async (gatewayPath: string, serviceName: string)=>{
    const main = path.resolve(gatewayPath, "../../")
    const inputPath = path.join(main, "src", "servers.json")
    const {default: servers} = await import(inputPath)
    servers.pop(serviceName)
    fs.writeFileSync(inputPath, JSON.stringify(servers, null, 2))
}

const app = async()=>{
   try{
        const WelcomeMsg = chalk.bgMagenta.white.bold("--- ✨ Welcome Team ! ✨ ---\n")
        log(WelcomeMsg)

        const {service} = await inquirer.prompt({
            type: "input",
            name: 'service',
            message: chalk.blue('Enter Service name || To Exit app Write :q \n')
        })

        if(service === ':q'){
            exitApp()
        }
        if(service === 'pipeline'){
            exitApp("Pipeline Name Not Allowed !")
        }

        const serviceName = validateService(service)
        const currentDir = process.cwd()
        const appPath = __dirname // App Folder Path

        const rootPath = currentDir
        const pipelinePath = path.resolve(appPath,'../') // Pipeline Folder Path
        const gatewayPath = path.join(path.resolve(currentDir, '../'), "gateway") // 
        const servicePath = path.join(rootPath,serviceName) // Service Folder Path

        const srcPath = path.join(servicePath,'src') // Src Folder Path
        const appFilePath = path.join(srcPath,'app.ts') // App.ts File Path
        
        // Files List for Copying to Pipeline Folder
        const filesListForCopy = [
            "tsconfig.json"
        ]

        // Files List for Copying to Service Folder
        const filesListForCreate = [
            ".controller.ts",
            ".service.ts",
            ".interface.ts",
            ".model.ts",
            ".enum.ts",
            ".middleware.ts",
            ".dto.ts",
            ".router.ts"
        ]

        // Service Folder Creation
        makeFolder(servicePath)

        // Src Folder Creation
        makeFolder(srcPath)

        // Change last port in pipeline .env file
        const newPort = getNewPort(pipelinePath)

        updateLastPort(pipelinePath, newPort)
        createEnvForNewService(pipelinePath, servicePath,newPort)
        createDockerFileForNewService(pipelinePath, servicePath, newPort)
        createPackageForNewService(serviceName, servicePath)

        // Creating app.ts
        fs.writeFileSync(appFilePath, appBoilerPlate(serviceName, newPort), "utf-8")

        // Copying files to Service Folder
        copyFiles(filesListForCopy,pipelinePath,servicePath)

        // Creating files in src folder
        createFiles(filesListForCreate,serviceName,srcPath)

        // Adding Gateway
        addGateway(gatewayPath, serviceName, newPort)

        // Adding Server
        await addServer(gatewayPath, serviceName)

        log(chalk.bgGreen.black.bold(" 🚀📦 Installing dependencies... Please wait ⏳✨ "));
        await Exec("npm install",{cwd: servicePath})
        log(chalk.bgYellow.black.bold(`Success - ${serviceName} created successfully !`))
        log(chalk.green.bold(`🚀 Browser service folder and write npm run dev`))
        exitApp()
        
   }
    catch(err)
    {
        if(err instanceof Error){
            log(chalk.bgRed.white.bold(`🛑 Error: ${err.message}`))
            app()
        }
    }
}

app()