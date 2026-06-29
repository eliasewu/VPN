#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IPTSP / net2app Platform — Uninstall Script
#  Removes all components: Asterisk, WireGuard, firewall rules,
#  web dashboard, nginx config, and all related data.
#
#  One-line uninstall:
#    curl -sL https://raw.githubusercontent.com/eliasewu/VPN/master/uninstall.sh | sudo bash
# ═══════════════════════════════════════════════════════════════════

set -e

GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
ok()   { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
info() { echo -e "${CYAN}[i]${NC} $1"; }

echo ""
echo "════════════════════════════════════════"
echo "  IPTSP / net2app — Uninstaller"
echo "════════════════════════════════════════"
echo ""

# Check root
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}Please run as root: sudo bash $0${NC}"
    exit 1
fi

# ── Confirmation ──
echo -e "${YELLOW}⚠️  WARNING: This will remove ALL IPTSP/net2app components:${NC}"
echo "   • Asterisk PBX (binary + configs)"
echo "   • WireGuard tunnels (wg0, wg1)"
echo "   • IPTSP firewall rules"
echo "   • Web dashboard (/var/www/iptsp)"
echo "   • Nginx IPTSP config"
echo "   • Credentials & logs"
echo "   • /opt/iptsp directory"
echo ""
read -p "Type 'yes' to confirm uninstall: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
    echo "Uninstall cancelled."
    exit 0
fi

echo ""

# ── 1. Stop & disable Asterisk ──
info "Stopping Asterisk..."
systemctl stop asterisk 2>/dev/null && ok "Asterisk stopped" || warn "Asterisk was not running"
systemctl disable asterisk 2>/dev/null && ok "Asterisk disabled" || warn "Asterisk not enabled"
rm -f /etc/systemd/system/asterisk.service
rm -f /lib/systemd/system/asterisk.service
systemctl daemon-reload 2>/dev/null || true
ok "Asterisk service removed"

# Kill any lingering asterisk processes
pkill -9 -f asterisk 2>/dev/null && warn "Killed lingering asterisk processes" || true

# ── 2. Stop & disable WireGuard ──
info "Stopping WireGuard tunnels..."
for IFACE in wg0 wg1; do
    if ip link show "$IFACE" &>/dev/null; then
        wg-quick down "$IFACE" 2>/dev/null && ok "WireGuard $IFACE down" || warn "Failed to bring down $IFACE"
    fi
    systemctl disable "wg-quick@$IFACE" 2>/dev/null || true
done
ok "WireGuard tunnels removed"

# ── 3. Remove firewall rules ──
info "Removing firewall rules..."
if command -v ufw &>/dev/null && ufw status | grep -q "active"; then
    ufw delete allow 5080/udp 2>/dev/null || true
    ufw delete allow 5060/udp 2>/dev/null || true
    ufw delete allow 51820/udp 2>/dev/null || true
    ufw delete allow 51821/udp 2>/dev/null || true
    ufw delete allow 5038/tcp 2>/dev/null || true
    ufw delete allow 10000:20000/udp 2>/dev/null || true
    ok "UFW rules removed"
elif command -v firewall-cmd &>/dev/null && systemctl is-active firewalld &>/dev/null; then
    firewall-cmd --permanent --remove-port=5080/udp 2>/dev/null || true
    firewall-cmd --permanent --remove-port=5060/udp 2>/dev/null || true
    firewall-cmd --permanent --remove-port=51820/udp 2>/dev/null || true
    firewall-cmd --permanent --remove-port=51821/udp 2>/dev/null || true
    firewall-cmd --permanent --remove-port=5038/tcp 2>/dev/null || true
    firewall-cmd --permanent --remove-port=10000-20000/udp 2>/dev/null || true
    firewall-cmd --reload 2>/dev/null || true
    ok "Firewalld rules removed"
else
    # iptables — remove rules (best effort)
    for PORT in 5080 5060 51820 51821; do
        iptables -D INPUT -p udp --dport "$PORT" -j ACCEPT 2>/dev/null || true
    done
    iptables -D INPUT -p tcp --dport 5038 -j ACCEPT 2>/dev/null || true
    iptables -D INPUT -p udp --dport 10000:20000 -j ACCEPT 2>/dev/null || true
    ok "iptables rules removed"
fi

# ── 4. Remove Asterisk binaries & libs ──
info "Removing Asterisk binaries..."
if [ -d /usr/src/asterisk-20* ]; then
    cd /usr/src/asterisk-20* 2>/dev/null && make uninstall &>/dev/null || true
    rm -rf /usr/src/asterisk-20*
    ok "Asterisk source removed"
fi

# Remove compiled binaries
rm -f /usr/sbin/asterisk
rm -f /usr/sbin/safe_asterisk
rm -f /usr/sbin/astdb2sqlite3
rm -f /usr/sbin/astconfigparser
rm -f /usr/sbin/astcanary
rm -rf /usr/lib/asterisk
ok "Asterisk binaries removed"

# ── 5. Remove Asterisk configs & data ──
info "Removing Asterisk configs & data..."
rm -rf /etc/asterisk
rm -rf /var/lib/asterisk
rm -rf /var/log/asterisk
rm -rf /var/spool/asterisk
rm -rf /var/run/asterisk
ok "Asterisk directories removed"

# ── 6. Remove WireGuard configs ──
info "Removing WireGuard configs..."
rm -f /etc/wireguard/wg0.conf
rm -f /etc/wireguard/wg1.conf
ok "WireGuard configs removed"

# ── 7. Remove web dashboard & nginx config ──
info "Removing web dashboard..."
rm -rf /var/www/iptsp
rm -f /etc/nginx/sites-available/iptsp
rm -f /etc/nginx/sites-enabled/iptsp
if command -v nginx &>/dev/null; then
    nginx -t &>/dev/null && systemctl reload nginx 2>/dev/null && ok "Nginx reloaded" || warn "Nginx reload skipped"
fi
ok "Web dashboard removed"

# ── 8. Remove /opt/iptsp ──
info "Removing /opt/iptsp..."
rm -rf /opt/iptsp
ok "/opt/iptsp removed"

# ── 9. Remove credentials file ──
info "Removing credentials..."
rm -f /root/.iptsp_credentials
rm -f /root/.iptsp_wireguard_keys
ok "Credentials removed"

# ── 10. Remove Kamailio API & auth services (if installed) ──
info "Cleaning up API services..."
systemctl stop kamailio-api 2>/dev/null || true
systemctl disable kamailio-api 2>/dev/null || true
rm -f /etc/systemd/system/kamailio-api.service
systemctl stop auth-api 2>/dev/null || true
systemctl disable auth-api 2>/dev/null || true
rm -f /etc/systemd/system/auth-api.service
systemctl daemon-reload 2>/dev/null || true
ok "API services cleaned"

# ── 11. Remove IP forwarding (if only set by us) ──
if grep -q "net.ipv4.ip_forward=1" /etc/sysctl.conf 2>/dev/null; then
    sed -i '/net.ipv4.ip_forward=1/d' /etc/sysctl.conf
    sysctl -p &>/dev/null || true
    ok "IP forwarding removed from sysctl.conf"
fi

# ── Done ──
echo ""
echo "════════════════════════════════════════"
echo -e "  ${GREEN}✅ UNINSTALL COMPLETE${NC}"
echo "════════════════════════════════════════"
echo ""
echo "  All IPTSP/net2app components have been removed."
echo ""
echo "  Remaining components (not removed):"
echo "  • WireGuard package  — apt remove wireguard wireguard-tools"
echo "  • Nginx              — apt remove nginx"
echo "  • Node.js            — apt remove nodejs"
echo ""
echo "  To reinstall, run:"
echo "  curl -sL https://raw.githubusercontent.com/eliasewu/VPN/master/install-server.sh | sudo bash"
echo ""
