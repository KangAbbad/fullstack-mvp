import { MembershipDTOSchema, type MembershipDTO } from '@starter/shared/auth'
import {
  CreateOrganizationInputSchema,
  type CreateOrganizationInput,
} from '@starter/shared/contracts'
import { getMessages } from '@starter/shared/i18n'
import { appLocale } from '@/lib/login'
import { ApiClientRequestError, apiCall, getClientApiBaseUrl } from '@/services/http'

export { CreateOrganizationInputSchema }
export type { CreateOrganizationInput }

export const CreateOrganizationResponseDTOSchema = MembershipDTOSchema
export type CreateOrganizationResponseDTO = MembershipDTO

/** Creates a new organization via `POST /api/organizations` where the caller becomes `owner`. */
export async function createOrganizationRequest(
  input: CreateOrganizationInput,
): Promise<CreateOrganizationResponseDTO> {
  const parsed = CreateOrganizationInputSchema.safeParse(input)
  if (!parsed.success) {
    const rawName = typeof input?.name === 'string' ? input.name.trim() : ''
    const messages = getMessages(appLocale)
    const message =
      rawName.length > 120
        ? messages.organization.nameTooLong
        : rawName.length === 0
          ? messages.organization.nameRequired
          : (parsed.error.issues[0]?.message ?? messages.api.validation)
    throw new ApiClientRequestError({
      status: 400,
      code: 'validation_error',
      message,
    })
  }

  return await apiCall({
    url: `${getClientApiBaseUrl()}/organizations`,
    schema: CreateOrganizationResponseDTOSchema,
    init: {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify(parsed.data),
    },
    fallbackErrorMessage: getMessages(appLocale).onboarding.errorFallback,
  })
}
