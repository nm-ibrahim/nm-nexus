export function identity<T>(value: T): T {
  return value
}

export function getId<T extends { id: number }>(
  item: T
): number {
  return item.id
}

const user = {
  id: 1,
  name: 'Ibrahim'
}

const task = {
  id: 2,
  title: 'Build NM Nexus'
}

console.log(getId(user))
console.log(getId(task))

const username = identity('Ibrahim')
const age = identity(20)

console.log(username)
console.log(age)