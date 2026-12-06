// NH 6-4: 고장 난 IPsec VPN 고치기(장애 드릴). 시작 = nh-06a 정답 상태 + 고장 세 가지:
//   BRANCH 1단계 DH 그룹 5(HQ는 14), BRANCH crypto ACL 목적지 오타(대칭 아님), HQ NAT 예외 누락(옛 ACL 1로 PAT).
// 증상은 고치는 순서에 따라 바뀐다: IKE 시도 없음(HQ 트래픽은 PAT 되고, BRANCH 트래픽은 crypto ACL에 안 맞음)
// → ACL을 고치면 BRANCH 쪽 ping이 IKE를 시작하지만 MM_NO_STATE(DH 그룹 불일치) → 그룹을 맞추면 QM_IDLE과 SA,
// HQ decaps는 늘지만 encaps는 0(응답이 PAT 됨) → NAT 예외를 되살리면 정상.
import base from './nh-06a-ipsec-site-to-site.mjs';
import { drill } from '../../tools/lab-kit.mjs';

const P1 = 'priority \\d+\\n\\tencryption algorithm:\\tAES - Advanced Encryption Standard \\(256 bit keys\\)\\.\\n\\thash algorithm:\\t\\tSecure Hash Standard 2 \\(256 bit\\)\\n\\tauthentication method:\\tPre-Shared Key\\n\\tDiffie-Hellman group:\\t#14 ';

export default drill(base, {
  id: 'nh-06d-ipsec-troubleshoot',
  title: 'NH 6-4 — 고장 난 IPsec VPN 고치기',
  level: 3,
  minutes: 45,
  topics: ['IPsec 장애 진단', 'show crypto isakmp sa', 'MM_NO_STATE', 'QM_IDLE', 'show crypto ipsec sa', '대칭 crypto ACL', 'NAT 예외', '장애 보고서'],
  task: `[장애 티켓] "어제 저녁 부산 물류센터(BRANCH) 라우터와 본사(HQ) 라우터 작업 뒤로 본사와 부산 LAN 사이 통신이 안 됩니다. 인터넷 웹 서버(WEB)는 양쪽 다 잘 됩니다."
6장 1절(nh-06a)에서 만든 IPsec 사이트 간 VPN이다. 작업 기록은 남아 있지 않다. 원인을 하나씩 찾아 고치고, 고칠 때마다 상태가 어떻게 바뀌는지 기록해 장애 보고서(증상 → 가설 → 확인 명령 → 원인 → 조치 → 재발 확인)를 쓴다.

[회사 기준] (nh-06a와 같다)
- 1단계: AES 256, SHA-256, 사전 공유 키 XocVpn2026, DH 그룹 14
- 2단계: esp-aes 256 + esp-sha256-hmac, 터널 모드
- 보호 대상: 10.20.10.0/24 ↔ 10.30.10.0/24 (양쪽 crypto ACL은 서로 대칭)
- 두 라우터 모두 VPN 트래픽은 주소 변환하지 않고, 나머지 LAN 트래픽은 Gi0/1 주소로 PAT 한다.
- BRANCH의 바깥 ACL OUTSIDE-IN은 유지한다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ | Gi0/0 / Gi0/1 | 10.20.10.1/24, 203.0.113.2/30 |
| BRANCH | Gi0/0 / Gi0/1 | 10.30.10.1/24, 198.51.100.2/30 |
| ISP | Gi0/0 / Gi0/1 / Gi0/2 | 203.0.113.1/30, 198.51.100.1/30, 203.0.113.65/26 |
| PC-HQ / PC-BR | | 10.20.10.10, 10.30.10.10 |
| WEB | | 203.0.113.80 |

[할 일]
1. PC-HQ → PC-BR, PC-BR → PC-HQ ping으로 증상을 재현하고 기록한다(첫 패킷은 협상 중 버려질 수 있다).
2. 두 라우터에서 show crypto isakmp sa, show crypto ipsec sa, show crypto isakmp policy, show access-lists, show ip nat translations를 차례로 보며 원인을 좁힌다.
3. 원인을 하나 고칠 때마다 다시 시험하고 상태 변화를 기록한다. 원인은 하나가 아닐 수 있다.
4. 고친 뒤 show ip nat translations에 상대 LAN(10.30.10.x) 항목이 남아 있으면 clear ip nat translation *로 지우고 다시 시험한다.

[확인]
- 양방향 ping, show crypto isakmp sa(QM_IDLE), show crypto ipsec sa(#pkts encaps·decaps가 양쪽에서 증가)
- PC-HQ·PC-BR → WEB(203.0.113.80) ping 유지`,
  inject: [
    { device: 'BRANCH', config: `crypto isakmp policy 10
      group 5
      exit
      no access-list 110
      access-list 110 permit ip 10.30.10.0 0.0.0.255 10.20.20.0 0.0.0.255` },
    { device: 'HQ', config: `no ip nat inside source list 120 interface GigabitEthernet0/1 overload
      ip nat inside source list 1 interface GigabitEthernet0/1 overload` },
  ],
  checks: [
    { id: 'vpn-hq-br', title: 'PC-HQ → PC-BR (VPN)', points: 3, type: 'ping', from: 'PC-HQ', to: '10.30.10.10' },
    { id: 'vpn-br-hq', title: 'PC-BR → PC-HQ (VPN)', points: 2, type: 'ping', from: 'PC-BR', to: '10.20.10.10' },
    { id: 'sa-hq', title: 'HQ IPsec SA 암호화·복호화 패킷', points: 2, type: 'ipsecSa', device: 'HQ', peer: '198.51.100.2', minEncaps: 1, minDecaps: 1 },
    { id: 'sa-br', title: 'BRANCH IPsec SA 암호화·복호화 패킷', points: 2, type: 'ipsecSa', device: 'BRANCH', peer: '203.0.113.2', minEncaps: 1, minDecaps: 1 },
    { id: 'ike', title: 'HQ ISAKMP SA QM_IDLE', points: 1, type: 'show', device: 'HQ', command: 'show crypto isakmp sa', match: '(198\\.51\\.100\\.2\\s+203\\.0\\.113\\.2|203\\.0\\.113\\.2\\s+198\\.51\\.100\\.2)\\s+QM_IDLE' },
    { id: 'p1-br', title: 'BRANCH 1단계 정책이 회사 기준(그룹 14)', points: 1, type: 'show', device: 'BRANCH', command: 'show crypto isakmp policy', match: P1 },
    { id: 'acl-br', title: 'BRANCH crypto ACL이 HQ와 대칭', points: 1, type: 'show', device: 'BRANCH', command: 'show crypto map', match: 'Extended IP access list \\S+\\n\\s+access-list \\S+ permit ip 10\\.30\\.10\\.0 0\\.0\\.0\\.255 10\\.20\\.10\\.0 0\\.0\\.0\\.255' },
    { id: 'no-nat', title: 'HQ NAT 표에 상대 LAN 항목 없음(NAT 예외)', points: 2, type: 'show', device: 'HQ', command: 'show ip nat translations', match: '10\\.30\\.10\\.', absent: true },
    { id: 'web-hq', title: 'PC-HQ → WEB (PAT 유지)', points: 1, type: 'ping', from: 'PC-HQ', to: '203.0.113.80' },
    { id: 'web-br', title: 'PC-BR → WEB (PAT 유지)', points: 1, type: 'ping', from: 'PC-BR', to: '203.0.113.80' },
    { id: 'acl-kept', title: 'BRANCH OUTSIDE-IN 유지', points: 1, type: 'config', device: 'BRANCH', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group OUTSIDE-IN in$' },
  ],
  fix: {
    config: {
      BRANCH: `crypto isakmp policy 10
        group 14
        exit
        no access-list 110
        access-list 110 permit ip 10.30.10.0 0.0.0.255 10.20.10.0 0.0.0.255`,
      HQ: `no ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip nat inside source list 120 interface GigabitEthernet0/1 overload`,
    },
    steps: [{ device: 'HQ', exec: ['clear ip nat translation *'] }],
  },
});
