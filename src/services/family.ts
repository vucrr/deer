import { callFamilyApi } from './cloud'

export type FamilyRole = 'owner' | 'editor' | 'viewer'

export interface Family {
  _id: string
  name: string
  inviteCode: string
  ownerOpenid: string
  createdAt: number
}

export interface FamilyMember {
  _id?: string
  openid: string
  role: FamilyRole
  nickname: string
  avatarUrl: string
  joinedAt: number
}

export interface FamilyInfo {
  openid: string
  family: Family | null
  members: FamilyMember[]
  role: '' | FamilyRole
}

export interface MemberProfile {
  nickname: string
  avatarUrl: string
}

export function fetchFamily(): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('getFamily')
}

export function createFamily(name: string, profile: MemberProfile): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('createFamily', { name, profile })
}

export function joinFamily(inviteCode: string, profile: MemberProfile): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('joinFamily', { inviteCode, profile })
}

export function leaveFamily(): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('leaveFamily')
}

export function removeFamilyMember(memberOpenid: string): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('removeMember', { memberOpenid })
}

export function setFamilyMemberRole(memberOpenid: string, role: 'editor' | 'viewer'): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('setMemberRole', { memberOpenid, role })
}

export function regenerateFamilyInvite(): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('regenerateInvite')
}

export function renameFamily(name: string): Promise<FamilyInfo> {
  return callFamilyApi<FamilyInfo>('renameFamily', { name })
}

export function updateMemberProfile(profile: MemberProfile): Promise<{ ok: boolean }> {
  return callFamilyApi<{ ok: boolean }>('updateMemberProfile', { profile })
}
