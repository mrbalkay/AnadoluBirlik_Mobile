Pod::Spec.new do |s|
  s.name           = 'CarAlert'
  s.version        = '1.0.0'
  s.summary        = 'Arac uyarisi adresini Kestirmeler eylemine aktarir'
  s.license        = 'UNLICENSED'
  s.author         = 'AnadoluBirlik Sigorta'
  s.homepage       = 'https://anadolubirliksigorta.com.tr'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
