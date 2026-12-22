export async function getAIResponse() {
  const response = await new Promise<string>((resolve) => {
    setTimeout(() => {
      resolve('Hello! I am NM Nexus AI.')
    }, 2000)
  })

  return response
}