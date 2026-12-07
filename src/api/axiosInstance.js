import axios from 'axios'
import { getAccessToken, clearAccessToken } from './authToken'

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
})

// 인증 토큰 연결
axiosInstance.interceptors.request.use((config) => {
  const token = getAccessToken()

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
})

// 로그인 만료 처리
// 토큰이 있을 때만 동작하므로 로그인 화면에서 비밀번호를 틀린 경우에는 영향이 없다.
// 403은 권한 부족과 구분이 안 되어 처리하지 않는다.
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getAccessToken()) {
      clearAccessToken()
      localStorage.removeItem('popQ_user')
      window.location.assign('/login')
    }
    return Promise.reject(error)
  }
)

export default axiosInstance