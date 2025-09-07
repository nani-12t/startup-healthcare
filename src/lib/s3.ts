import AWS from 'aws-sdk'
import { v4 as uuidv4 } from 'uuid'

// Configure AWS SDK for MinIO
const s3Client = new AWS.S3({
  endpoint: `${process.env.MINIO_ENDPOINT}:${process.env.MINIO_PORT}`,
  accessKeyId: process.env.MINIO_ACCESS_KEY,
  secretAccessKey: process.env.MINIO_SECRET_KEY,
  s3ForcePathStyle: true,
  signatureVersion: 'v4',
  sslEnabled: process.env.MINIO_USE_SSL === 'true'
})

const bucketName = process.env.MINIO_BUCKET || 'medical-records'

export async function uploadFile(
  file: Buffer,
  fileName: string,
  contentType: string,
  folder: string = 'uploads'
): Promise<string> {
  const key = `${folder}/${uuidv4()}-${fileName}`
  
  const params: AWS.S3.PutObjectRequest = {
    Bucket: bucketName,
    Key: key,
    Body: file,
    ContentType: contentType,
    ACL: 'private'
  }
  
  try {
    await s3Client.putObject(params).promise()
    return key
  } catch (error) {
    console.error('Error uploading file to S3:', error)
    throw new Error('Failed to upload file')
  }
}

export async function generatePresignedUrl(
  key: string,
  expiresIn: number = 3600
): Promise<string> {
  const params: AWS.S3.GetObjectRequest = {
    Bucket: bucketName,
    Key: key
  }
  
  try {
    const url = await s3Client.getSignedUrlPromise('getObject', {
      ...params,
      Expires: expiresIn
    })
    return url
  } catch (error) {
    console.error('Error generating presigned URL:', error)
    throw new Error('Failed to generate download URL')
  }
}

export async function deleteFile(key: string): Promise<void> {
  const params: AWS.S3.DeleteObjectRequest = {
    Bucket: bucketName,
    Key: key
  }
  
  try {
    await s3Client.deleteObject(params).promise()
  } catch (error) {
    console.error('Error deleting file from S3:', error)
    throw new Error('Failed to delete file')
  }
}

export async function ensureBucketExists(): Promise<void> {
  try {
    await s3Client.headBucket({ Bucket: bucketName }).promise()
  } catch (error) {
    if ((error as any).statusCode === 404) {
      // Bucket doesn't exist, create it
      await s3Client.createBucket({ Bucket: bucketName }).promise()
      console.log(`Created bucket: ${bucketName}`)
    } else {
      throw error
    }
  }
}

export function getFileUrl(key: string): string {
  return `${process.env.MINIO_ENDPOINT}:${process.env.MINIO_PORT}/${bucketName}/${key}`
}
