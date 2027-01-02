# Üretilen Xcode projesinde YALNIZ uygulama hedefini, iş akışının kendi
# sertifikası ve profiliyle elle imzalanacak şekilde ayarlar. CocoaPods
# hedeflerine dokunulmaz (komut satırından genel imza ayarı vermek onları
# bozar).
#
# Kullanım: ruby scripts/ios-manual-signing.rb <proje.xcodeproj> <TEAM_ID> <PROFIL_ADI>
require 'xcodeproj'

project_path, team, profile = ARGV
abort 'Kullanım: ios-manual-signing.rb <xcodeproj> <team> <profil>' unless project_path && team && profile

project = Xcodeproj::Project.open(project_path)
apps = project.native_targets.select { |t| t.product_type == 'com.apple.product-type.application' }
abort 'Uygulama hedefi bulunamadı' if apps.empty?

apps.each do |target|
  target.build_configurations.each do |config|
    next unless config.name == 'Release'
    s = config.build_settings
    s['CODE_SIGN_STYLE'] = 'Manual'
    s['DEVELOPMENT_TEAM'] = team
    s['CODE_SIGN_IDENTITY'] = 'Apple Distribution'
    s['CODE_SIGN_IDENTITY[sdk=iphoneos*]'] = 'Apple Distribution'
    s['PROVISIONING_PROFILE_SPECIFIER'] = profile
  end
  # Proje düzeyindeki otomatik imza işaretini de kapat
  attrs = project.root_object.attributes['TargetAttributes'] ||= {}
  (attrs[target.uuid] ||= {})['ProvisioningStyle'] = 'Manual'
  (attrs[target.uuid])['DevelopmentTeam'] = team
  puts "İmza ayarlandı: #{target.name} → #{profile}"
end

project.save
